import { Badge, Icon, Input, ListCard, Pill, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { Photo } from '@/components/photo';
import { useApi } from '@/lib/api';
import { useTeamPath } from '@/lib/coach';
import { dots } from '@/lib/format';
import { go } from '@/lib/nav';
import type { CoachPlayers } from '@/types';

export default function Players() {
  const path = useTeamPath();
  const q = useApi<CoachPlayers>(path('/coach/players'));
  const [find, setFind] = useState('');
  const [show, setShow] = useState<'all' | 'ok' | 'hold'>('all');
  const count = q.data?.items.length ?? 0;
  return (
    <Page q={q} noBack big title={tr('My players')} subtitle={q.data ? dots(q.data.team.name, count === 1 ? tr('1 player') : tr('{n} players', { n: count })) : undefined} gap={16}>
      {({ items }) => {
        const held = items.filter((p) => p.onHold).length;
        const rows = items.filter((p) => (show === 'all' || (show === 'hold') === p.onHold) && p.fullName.toLowerCase().includes(find.trim().toLowerCase()));
        return (
          <>
            <Input placeholder={tr('Search players')} value={find} onChangeText={setFind} testID="search" autoCorrect={false} />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Pill label={tr('All {n}', { n: items.length })} selected={show === 'all'} onPress={() => setShow('all')} />
              <Pill label={tr('Cleared {n}', { n: items.length - held })} selected={show === 'ok'} onPress={() => setShow('ok')} />
              <Pill label={tr('Medical hold {n}', { n: held })} selected={show === 'hold'} onPress={() => setShow('hold')} />
            </Row>
            {rows.length ? (
              <ListCard>
                {rows.map((p) => (
                  <Tap key={p.playerId} onPress={() => go(`/coach/players/${p.playerId}`)} label={dots(p.fullName, p.onHold ? tr('Medical hold') : null)} testID={`player-${p.fullName}`}>
                    <Row gap={12} style={{ minHeight: 68 }}>
                      <Photo name={p.fullName} size={40} />
                      <View style={{ flex: 1 }}><T v="15S">{p.fullName}</T><T v="12M" c="steel">{dots(p.jerseyNumber != null ? `#${p.jerseyNumber}` : null, p.position)}</T></View>
                      {p.onHold ? <View style={{ justifyContent: 'center' }}><Badge label={tr('Medical hold')} bg="redTint" c="red" /></View> : p.attendance === null ? null : <View style={{ alignItems: 'flex-end' }}><T v="15B">{`${p.attendance}%`}</T><T v="11M" c="steel">{tr('attendance')}</T></View>}
                      <Icon name="chevronSmall" size={18} c="steel" />
                    </Row>
                  </Tap>
                ))}
              </ListCard>
            ) : <StateView mode="empty" icon="family" title={items.length ? tr('No players found') : tr('No players yet')} message={items.length ? tr('Try another name or filter.') : tr('Players appear here once the club approves their registration.')} />}
          </>
        );
      }}
    </Page>
  );
}
