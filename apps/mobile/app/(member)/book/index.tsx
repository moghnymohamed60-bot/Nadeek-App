import { Badge, Button, Card, Pill, Row, Section, StateView, T, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { api, useApi, useSend } from '@/lib/api';
import { hourRange } from '@/lib/booking';
import { dots, firstName, fmtDay, fmtEgp } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { Court, List, OpenGame } from '@/types';

export default function Courts() {
  const [sport, setSport] = useState<Court['sportType'] | null>(null);
  const q = useApi<List<Court>>('/courts');
  const games = useApi<List<OpenGame>>('/bookings/open');
  const join = useSend((id: string) => api.post(`/bookings/${id}/join`));
  const others = (games.data?.items ?? []).filter((g) => !g.isMine);

  return (
    <Page q={q} title={tr('Book facilities')} gap={16}>
      {({ items }) => {
        const shown = items.filter((c) => !sport || c.sportType === sport);
        return (
          <>
            <Row gap={8}>
              <Pill label={tr('All courts')} selected={!sport} onPress={() => setSport(null)} />
              <Pill label={tr('Padel')} selected={sport === 'PADEL'} onPress={() => setSport('PADEL')} />
              <Pill label={tr('Football')} selected={sport === 'FOOTBALL'} onPress={() => setSport('FOOTBALL')} />
            </Row>
            {shown.length === 0 ? <StateView mode="empty" icon="calendar" title={tr('No courts to book')} message={tr('The club has not opened any courts here yet.')} /> : null}
            {shown.map((c) => (
              <Card key={c.id} pad={14} r={16} gap={8}>
                <Image source={picture(c.photoUrl, 'court-padel')} style={{ width: '100%', height: 90, borderRadius: 11 }} resizeMode="cover" accessibilityIgnoresInvertColors />
                <T v="17S">{c.name}</T>
                <T v="12M" c="steel">{c.surface}</T>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="12S" c="ink" flex>{dots(tr('{n} players', { n: c.players }), tr('{price} / hour', { price: fmtEgp(c.pricePerHourEgp) }))}</T>
                  <Button small label={tr('View times')} onPress={() => go(`/book/${c.id}`)} testID={`court-${c.name}`} />
                </Row>
              </Card>
            ))}
            {others.length ? (
              <Section big title={tr('Open games')} right={tr('Join other members')}>
                {others.map((g) => (
                  <Card key={g.id} pad={16} r={16} gap={8}>
                    <Row align="flex-start">
                      <View style={{ flex: 1 }}>
                        <T v="15S">{g.courtName}</T>
                        <T v="12M" c="steel">{dots(fmtDay(g.day), hourRange(g.startHour, g.durationHours))}</T>
                        <T v="12M" c="steel">{tr('Hosted by {name}', { name: firstName(g.hostName) })}</T>
                      </View>
                      {g.joined ? <Badge label={tr('You joined')} bg="limeTint" c="limeDark" /> : (
                        <Button small label={tr('Join')} kind="secondary" loading={join.isPending && join.variables === g.id} onPress={() => join.mutate(g.id)} />
                      )}
                    </Row>
                    <T v="12S" c="ink">{g.spotsLeft === 1 ? tr('1 spot left') : tr('{n} spots left', { n: g.spotsLeft })}</T>
                  </Card>
                ))}
                <ErrorLine error={join.error} />
              </Section>
            ) : null}
          </>
        );
      }}
    </Page>
  );
}
