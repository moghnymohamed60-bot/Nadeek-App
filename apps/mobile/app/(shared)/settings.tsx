import { Button, ConfirmDialog, IconTile, ListCard, ListRow, Row, Section, Sheet, T, Toggle, tr } from '@sportex/ui';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Share, View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { api, queryClient, useApi, useSend } from '@/lib/api';
import { pickAndUpload, saveText } from '@/lib/files';
import { go } from '@/lib/nav';
import { logOut } from '@/lib/session';
import { useAuth } from '@/store/auth';
import type { PreferencesView } from '@/types';

type Key = 'trainingReminders' | 'clubNews' | 'paymentAlerts' | 'twoStep' | 'calendarSync';

export default function Settings() {
  const q = useApi<PreferencesView>('/account/preferences');
  const { user, biometric, setBiometric } = useAuth();
  const member = user?.role === 'MEMBER';
  const [hasFace, setHasFace] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [leave, setLeave] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]).then(([a, b]) => setHasFace(a && b));
  }, []);

  const save = useSend((change: Partial<Record<Key, boolean>>) => api.put<PreferencesView>('/account/preferences', change), (out, change) => {
    queryClient.setQueryData(['/account/preferences'], out);
    if (change.calendarSync) setCalendar(true);
  });
  const photo = useSend(async () => {
    const file = await pickAndUpload(['image/jpeg', 'image/png']);
    if (file) await api.post('/files/avatar', { fileKey: file.fileKey });
    return !!file;
  });
  const copy = useSend(async () => saveText('sportex-my-data.json', JSON.stringify(await api.get('/members/me/export'), null, 2)));
  const face = async (on: boolean) => {
    if (on) {
      const ok = await LocalAuthentication.authenticateAsync({ promptMessage: tr('Turn on Face ID login') });
      if (!ok.success) return;
    }
    await setBiometric(on);
  };

  const row = (icon: React.ComponentProps<typeof IconTile>['name'], title: string, sub: string, value: boolean, onChange: (v: boolean) => void, disabled = false) => (
    <ListRow icon={icon} title={title} subtitle={sub} right={<Toggle label={title} value={value} onChange={onChange} disabled={disabled} />} />
  );

  return (
    <Page q={q} title={tr('Settings')}>
      {(p) => {
        const toggle = (icon: React.ComponentProps<typeof IconTile>['name'], key: Key, title: string, sub: string) => row(icon, title, sub, p[key], (v) => save.mutate({ [key]: v }), save.isPending);
        return (
          <>
            <ErrorLine error={save.error} />
            <Section title={tr('Notifications')}>
              <ListCard>
                {toggle('calendar', 'trainingReminders', tr('Training reminders'), tr('Before court and gym sessions'))}
                {toggle('news', 'clubNews', tr('Club news'), tr('News and announcements'))}
                {member ? toggle('payments', 'paymentAlerts', tr('Payment alerts'), tr('Receipts and renewal reminders')) : null}
              </ListCard>
            </Section>
            <Section title={tr('Security')}>
              <ListCard>
                <ListRow icon="key" title={tr('Change password')} subtitle={tr('Update your login password')} onPress={() => go('/change-password')} />
                {row('lock', tr('Face ID login'), hasFace ? tr('Log in with Face ID') : tr('Not available on this device'), biometric, (v) => void face(v), !hasFace)}
                {toggle('shield', 'twoStep', tr('Two-step verification'), tr('Extra code when logging in'))}
              </ListCard>
            </Section>
            {member ? (
              <Section title={tr('Preferences')}>
                <ListCard>
                  {toggle('calendar', 'calendarSync', tr('Calendar sync'), tr('Add sessions to your calendar'))}
                  {p.calendarSync && p.calendarUrl ? <ListRow icon="plus" title={tr('Connect your calendar')} subtitle={tr('Open the link in your calendar app')} onPress={() => setCalendar(true)} /> : null}
                </ListCard>
              </Section>
            ) : null}
            <Section title={tr('Privacy and support')}>
              <ErrorLine error={photo.error ?? copy.error} />
              <ListCard>
                {member ? <ListRow icon="profile" title={tr('Profile photo')} subtitle={photo.isPending ? tr('Uploading…') : photo.data ? tr('Your new photo is saved') : tr('Visible to club staff')} onPress={() => photo.mutate(undefined)} /> : null}
                {member ? <ListRow icon="file" title={tr('Download my data')} subtitle={copy.isPending ? tr('Preparing…') : tr('Everything the club keeps about you')} onPress={() => copy.mutate(undefined)} /> : null}
                <ListRow icon="help" title={tr('Help center')} subtitle={tr('Common questions')} onPress={() => go('/help')} />
                <ListRow icon="news" title={tr('Contact the club')} subtitle={tr('Message the administration')} onPress={() => go('/contact')} />
              </ListCard>
            </Section>
            {member ? null : (
              <ListCard>
                <ListRow icon="shield" title={tr('Privacy policy')} onPress={() => go('/privacy')} />
                <ListRow icon="logout" iconBg="greyTint" iconColor="navy" title={tr('Log out')} chevron={false} onPress={() => setLeave(true)} />
              </ListCard>
            )}
            <T v="12M" c="steel" center>{tr('Sportex 1.0  •  Made in Cairo')}</T>

            <ConfirmDialog visible={leave} title={tr('Log out?')} message={tr('You need your email and password to log in again.')} safe={tr('Stay logged in')} action={tr('Log out')} onClose={() => setLeave(false)} onConfirm={() => void logOut()} />
            <Sheet visible={calendar && !!p.calendarUrl} onClose={() => setCalendar(false)} title={tr('Connect your calendar')}>
              <T v="14M" c="steel">{tr('Your phone’s calendar can follow your training. New and changed sessions appear by themselves. Keep this link private: anyone who has it can see your training times.')}</T>
              <Row gap={10}>
                <View style={{ flex: 1 }}><Button small label={tr('Open calendar')} onPress={() => void Linking.openURL(p.calendarUrl!.replace(/^https?:/, 'webcal:')).catch(() => {})} /></View>
                <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Share link')} onPress={() => void Share.share({ message: p.calendarUrl! }).catch(() => {})} /></View>
              </Row>
              <T v="12M" c="steel" selectable>{p.calendarUrl}</T>
            </Sheet>
          </>
        );
      }}
    </Page>
  );
}
