import { Card, Icon, IconTile, ListCard, ListRow, Row, Section, StateView, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dots } from '@/lib/format';
import { go } from '@/lib/nav';
import { sportIcon } from '@/lib/sports';
import type { List, Registration, Sport } from '@/types';

export default function Sports() {
  const q = useApi<List<Sport>>('/sports');
  const mine = useApi<List<Registration>>('/registrations/me');
  const open = (mine.data?.items ?? []).filter((r) => r.status === 'PENDING');
  const count = q.data?.items.length;

  return (
    <Page q={q} title={tr('Join a sport')} subtitle={count ? tr('{n} sports  •  teams and academies by age', { n: count }) : undefined}>
      {({ items }) => {
        const playing = items.filter((s) => s.myAgeGroup);
        const team = items.filter((s) => s.isTeamSport && !s.myAgeGroup);
        const single = items.filter((s) => !s.isTeamSport && !s.myAgeGroup);
        const ages = team.filter((s) => s.teamCount > 0);
        if (!items.length) return <StateView mode="empty" icon="trophy" title={tr('No sports yet')} message={tr('The club has not opened registration yet.')} />;
        return (
          <>
            {playing.map((s) => (
              <Tap key={s.id} onPress={() => go(`/register/${s.id}`)} label={tr('Your sport, {name}', { name: s.name })}>
                <Card bg="navy" pad={18} r={22}>
                  <Row gap={14}>
                    <IconTile name={sportIcon(s.slug)} bg="white" c="navy" size={52} r={14} icon={24} />
                    <View style={{ flex: 1 }}>
                      <T v="12S" c="lime">{tr('Your sport')}</T>
                      <T v="20B" c="onDark">{s.name}</T>
                      <T v="13M" c="onDarkMuted">{tr('You play in {group}  •  see other teams', { group: s.myAgeGroup! })}</T>
                    </View>
                    <Icon name="chevronSmall" size={20} c="white" />
                  </Row>
                </Card>
              </Tap>
            ))}
            {open.length ? (
              <Section title={tr('Waiting for review')}>
                <ListCard>
                  {open.map((r) => <ListRow key={r.id} icon="clock" iconBg="amberTint" iconColor="amber" title={dots(r.sportName, r.ageGroup)} subtitle={r.memberName} onPress={() => go(`/register/status/${r.id}`)} />)}
                </ListCard>
              </Section>
            ) : null}
            {team.length ? (
              <Section big title={tr('Team sports')} right={ages.length ? tr('Ages {from}–{to}', { from: Math.min(...ages.map((s) => s.minAge ?? 99)), to: Math.max(...ages.map((s) => s.maxAge ?? 0)) }) : undefined}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -5 }}>
                  {team.map((s) => (
                    <View key={s.id} style={{ width: '50%', padding: 5 }}>
                      <Tap onPress={() => go(`/register/${s.id}`)} label={s.name} testID={`sport-${s.slug}`}>
                        <Card pad={16} r={18} gap={12}>
                          <IconTile name={sportIcon(s.slug)} size={44} r={14} icon={24} />
                          <View>
                            <T v="16B">{s.name}</T>
                            <T v="12M" c="steel">{s.teamCount ? tr('Teams and academies') : tr('Opening soon')}</T>
                          </View>
                        </Card>
                      </Tap>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}
            {single.length ? (
              <Section big title={tr('Individual sports')} right={tr('{n} sports', { n: single.length })}>
                <ListCard>
                  {single.map((s) => <ListRow key={s.id} testID={`sport-${s.slug}`} left={<IconTile name={sportIcon(s.slug)} r={14} icon={24} />} title={s.name} subtitle={s.description ?? tr('Academy and training')} onPress={() => go(`/register/${s.id}`)} />)}
                </ListCard>
              </Section>
            ) : null}
          </>
        );
      }}
    </Page>
  );
}
