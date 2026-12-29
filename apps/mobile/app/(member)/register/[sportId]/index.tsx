import { Badge, Card, StateView, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dots } from '@/lib/format';
import { go } from '@/lib/nav';
import type { TeamItem, TeamsView } from '@/types';

export default function Teams() {
  const { sportId } = useLocalSearchParams<{ sportId: string }>();
  const q = useApi<TeamsView>(`/sports/${sportId}/teams`);

  const grid = (d: TeamsView, title: string, teams: TeamItem[]) => {
    const me = d.members.find((m) => m.isMe)?.id ?? '';
    return teams.length ? (
      <View style={{ gap: 10 }}>
        <T v="17S" accessibilityRole="header">{title}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>
          {teams.map((t) => {
            const born = t.born ? (t.born.from === t.born.to ? tr('Born {year}', { year: t.born.to }) : tr('Born {from} to {to}', { from: t.born.from, to: t.born.to })) : tr('All ages');
            const twins = teams.filter((x) => x.ageGroup === t.ageGroup).length > 1;
            return (
              <View key={t.id} style={{ width: '50%', padding: 4 }}>
                <Tap onPress={() => go(`/register/${sportId}/${t.id}`)} label={`${t.ageGroup}, ${born}`} testID={`team-${t.ageGroup}`}>
                  <Card pad={14} r={16} gap={2} style={{ minHeight: 104 }}>
                    <T v="17B">{t.ageGroup}</T>
                    {twins ? <T v="12M" c="steel" numberOfLines={1}>{t.name}</T> : null}
                    <T v="12S" c="steel">{dots(born, !t.joined.includes(me) && t.fits.includes(me) && tr('Your age'))}</T>
                    {t.joined.includes(me) ? <Badge label={tr('Your team')} bg="limeTint" c="limeDark" /> : t.isFull ? <Badge label={tr('Full')} bg="redTint" c="red" /> : t.requested.includes(me) ? <Badge label={tr('Requested')} bg="amberTint" c="amber" /> : null}
                  </Card>
                </Tap>
              </View>
            );
          })}
        </View>
      </View>
    ) : null;
  };
  return (
    <Page q={q} title={q.data ? tr('{sport} teams', { sport: q.data.sport.name }) : tr('Join a sport')}>
      {(d) => {
        const academies = d.items.filter((t) => t.isAcademy);
        const teams = d.items.filter((t) => !t.isAcademy);
        if (!d.items.length) return <StateView mode="empty" icon="trophy" title={tr('No teams yet')} message={tr('Teams for this sport are not open for registration yet.')} />;
        return (
          <>
            {grid(d, tr('Academies  •  Ages {from} to {to} (by birth year)', { from: Math.min(...academies.map((t) => t.minAge)), to: Math.max(...academies.map((t) => t.maxAge)) }), academies)}
            {grid(d, dots(tr('Teams'), teams.length > 1 ? tr('{first} to {last}', { first: teams[0]!.ageGroup, last: teams[teams.length - 1]!.ageGroup }) : teams[0]?.ageGroup), teams)}
          </>
        );
      }}
    </Page>
  );
}
