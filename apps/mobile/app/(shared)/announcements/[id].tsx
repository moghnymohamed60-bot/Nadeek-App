import { Button, Card, Fact, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Image } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dayOf, fmtLong } from '@/lib/format';
import { picture } from '@/lib/images';
import { back, go } from '@/lib/nav';
import type { Story } from '@/types';

/** News about renewals and registration can be acted on straight away. */
const ACTIONS: Record<string, [string, string]> = {
  Membership: ['Renew membership', '/membership/renew'],
  Swimming: ['See the teams', '/register'],
  Courts: ['Book a court', '/book'],
};

export default function Announcement() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<Story>(`/announcements/${id}`);
  return (
    <Page q={q} title={tr('Club announcement')}>
      {(s) => (
        <Card r={16}>
          {s.imageUrl ? <Image source={picture(s.imageUrl)} style={{ width: '100%', height: 170, borderRadius: 14 }} accessible={false} /> : null}
          <T v="12S" c="ink">{s.category === 'Club administration' ? tr('Club news & announcements') : s.category}</T>
          <T v="24B" accessibilityRole="header">{s.title}</T>
          <T v="17M" style={{ lineHeight: 28 }}>{s.body}</T>
          {s.eventDate ? <Fact label={tr('When')} value={[fmtLong(dayOf(s.eventDate)), s.eventTime].filter(Boolean).join(', ')} /> : null}
          {s.eventPlace ? <Fact label={tr('Where')} value={s.eventPlace} /> : null}
          {ACTIONS[s.category] ? <Button small label={tr(ACTIONS[s.category]![0])} onPress={() => go(ACTIONS[s.category]![1])} /> : null}
          <Button small kind="secondary" label={tr('Back to club news')} onPress={back} />
        </Card>
      )}
    </Page>
  );
}
