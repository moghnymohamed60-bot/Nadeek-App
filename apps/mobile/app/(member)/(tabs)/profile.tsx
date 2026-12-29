import { Avatar, Button, Card, colors, ConfirmDialog, Icon, IconTile, ListCard, ListRow, Row, Section, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { Photo } from '@/components/photo';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { dayParts, dots, memberType, relationLabel } from '@/lib/format';
import { go } from '@/lib/nav';
import { logOut } from '@/lib/session';
import { useAuth } from '@/store/auth';
import type { Profile } from '@/types';

export default function ProfileTab() {
  const q = useApi<Profile>('/members/me/profile');
  const [ask, setAsk] = useState<'logout' | 'delete' | null>(null);
  const remove = useSend((password: string) => api.post('/auth/delete-account', { password }), () => void useAuth.getState().clearAuth());

  return (
    <Page
      q={q} noBack big title={tr('My profile')}
      right={
        <Tap onPress={() => go('/settings')} label={tr('Settings')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="settings" size={20} c="navy" />
        </Tap>
      }
    >
      {(p) => {
        const born = dayParts(p.birthDate);
        const facts: [string, string][] = [[p.membershipNo, tr('Member ID')], [`${born.date} ${born.monthShort} ${born.year}`, tr('Born')], [String(p.age), tr('Age')]];
        return (
          <>
            <Card r={24} gap={16} style={{ alignItems: 'center' }}>
              <Photo name={p.fullName} memberId={p.id} has={p.hasPhoto} size={80} bg="blue" c="white" ring />
              <View style={{ alignItems: 'center', gap: 6 }}>
                <T v="22B" center>{p.fullName}</T>
                <View style={{ backgroundColor: colors.tint, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 }}>
                  <T v="12S" c="ink">{dots(memberType(p.type), p.teams[0]?.teamName)}</T>
                </View>
              </View>
              <Row gap={0} style={{ alignSelf: 'stretch', backgroundColor: colors.bg, borderRadius: 16, padding: 12 }}>
                {facts.map(([value, label], i) => (
                  <View key={label} style={{ flex: 1, alignItems: 'center', borderStartWidth: i ? 1 : 0, borderColor: 'rgba(16,24,45,0.08)' }}>
                    <T v="15B" numberOfLines={1}>{value}</T>
                    <T v="12M" c="steel">{label}</T>
                  </View>
                ))}
              </Row>
              <Button small kind="secondary" icon="membership" label={tr('View membership card')} onPress={() => go('/membership')} style={{ alignSelf: 'stretch' }} />
            </Card>

            <Row gap={10}>
              {([['dashboard', tr('Dashboard'), '/dashboard'], ['recovery', tr('Recovery'), '/recovery'], ['payments', tr('Payments'), '/payments']] as const).map(([icon, label, href]) => (
                <Tap key={href} onPress={() => go(href)} label={label} style={{ flex: 1 }}>
                  <Card pad={14} r={18} gap={8} style={{ alignItems: 'center' }}>
                    <IconTile name={icon} />
                    <T v="13S">{label}</T>
                  </Card>
                </Tap>
              ))}
            </Row>

            <Section title={tr('Family')} more={tr('Manage')} onMore={() => go('/family')}>
              <ListCard>
                {p.family.length ? p.family.map((f) => (
                  <ListRow key={f.linkId} left={<Avatar name={f.fullName} />} title={f.fullName} onPress={() => go(`/family/${f.memberId}`)}
                    subtitle={dots(relationLabel(f.relation, f.gender), !f.verified ? tr('waiting for the club') : f.type === 'MAIN' && f.relation === 'PARENT' ? tr('main member') : tr('ID {no}', { no: f.membershipNo }))} />
                )) : <ListRow icon="plus" title={tr('Add a family member')} subtitle={tr('Link their membership to yours')} onPress={() => go('/family/add')} />}
              </ListCard>
            </Section>

            <Section title={tr('Account')}>
              <ListCard>
                <ListRow icon="settings" title={tr('Settings')} subtitle={tr('Notifications, security, preferences')} onPress={() => go('/settings')} />
                <ListRow icon="bell" title={tr('Notifications')} subtitle={p.unread ? tr('{n} unread', { n: p.unread }) : tr('All read')} badge={p.unread} onPress={() => go('/notifications')} />
                <ListRow icon="shield" title={tr('Privacy policy')} onPress={() => go('/privacy')} />
                <ListRow icon="info" title={tr('About us')} onPress={() => go('/about')} />
              </ListCard>
            </Section>
            <ListCard>
              <ListRow icon="logout" iconBg="greyTint" iconColor="navy" title={tr('Log out')} onPress={() => setAsk('logout')} chevron={false} testID="logout" />
              <ListRow icon="trash" danger title={tr('Delete account')} onPress={() => setAsk('delete')} chevron={false} testID="delete-account" />
            </ListCard>

            <ConfirmDialog visible={ask === 'logout'} title={tr('Log out?')} message={tr('You need your email and password to log in again.')} safe={tr('Stay logged in')} action={tr('Log out')} onClose={() => setAsk(null)} onConfirm={() => void logOut()} />
            <ConfirmDialog
              visible={ask === 'delete'} title={tr('Delete your account?')} password
              message={tr('This deletes:\n•  Your bookings and court reservations\n•  Your links to family members\n•  Your payment history and receipts\nYou are logged out now. The club can bring the account back for 30 days. After that it can’t be undone.')}
              safe={tr('Keep my account')} action={tr('Delete account')} loading={remove.isPending} error={remove.error ? errorText(remove.error) : null}
              onClose={() => { setAsk(null); remove.reset(); }} onConfirm={(password) => remove.mutate(password)}
            />
          </>
        );
      }}
    </Page>
  );
}
