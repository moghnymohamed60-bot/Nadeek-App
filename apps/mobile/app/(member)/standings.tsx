import { Avatar, Badge, Bar, Card, colors, ListCard, MoreLink, Row, StateView, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { ResultTile, shortTeam } from '@/components/result-tile';
import { useApi } from '@/lib/api';
import { dots, fmtDay, fmtShort, fmtTime, ordinal, signed } from '@/lib/format';
import type { Position, StandingsView } from '@/types';

/** The upper half plays on, the last quarter goes down. */
const zones = (teams: number) => ({ up: Math.floor(teams / 2), down: teams - Math.floor(teams / 4) + 1 });
const pts = (n: number) => (n === 1 ? tr('1 pt') : tr('{n} pts', { n }));

function Place({ p, name }: { p: Position; name: string }) {
  const { up, down } = zones(p.teams);
  const fact = (value: string, label: string) => <View><T v="20B" c="onDark">{value}</T><T v="11S" c="onDarkMuted">{label}</T></View>;
  const key = (color: string, label: string) => <Row gap={6}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} /><T v="12S" c="onDarkMuted">{label}</T></Row>;
  const box = (value: string, label: string) => (
    <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' }}><T v="16B" c="onDark">{value}</T><T v="12M" c="onDarkMuted">{label}</T></View>
  );
  const first = p.leader.name === name;
  return (
    <Card bg="navy" r={24} gap={18}>
      <Row gap={16}>
        <View style={{ alignItems: 'center' }}>
          <T v="46B" c="lime" style={{ lineHeight: 60 }}>{ordinal(p.place)}</T>
          <T v="13M" c="onDarkMuted">{tr('of {n} teams', { n: p.teams })}</T>
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {p.place <= up ? <Badge label={tr('Play-off place')} bg="lime" c="navy" /> : p.place >= down ? <Badge label={tr('Relegation place')} bg="redTint" c="red" /> : null}
          <Row gap={16}>
            {p.drawn ? fact(`${p.won}–${p.drawn}–${p.lost}`, tr('Won–drawn–lost')) : fact(`${p.won}–${p.lost}`, tr('Won–lost'))}
            {fact(String(p.points), tr('Points'))}
            {fact(signed(p.difference), tr('Point diff'))}
          </Row>
        </View>
      </Row>
      <View style={{ gap: 8 }}>
        <Row gap={4} align="stretch">
          {Array.from({ length: p.teams }, (_, i) => i + 1).map((n) => (
            <View key={n} style={{ flex: 1, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: n === p.place ? colors.lime : n >= down ? 'rgba(232,131,124,0.45)' : n <= up ? 'rgba(244,247,251,0.22)' : 'rgba(244,247,251,0.1)' }}>
              <T v="13B" c={n === p.place ? 'navy' : 'onDark'}>{n}</T>
            </View>
          ))}
        </Row>
        <Row gap={14}>{key('rgba(244,247,251,0.5)', tr('Play-offs {a}–{b}', { a: 1, b: up }))}{down <= p.teams ? key('#E8837C', tr('Relegation {a}–{b}', { a: down, b: p.teams })) : null}</Row>
      </View>
      <Row gap={8}>
        {p.behindNext !== null ? box(pts(p.behindNext), tr('behind {place}', { place: ordinal(p.place - 1) })) : null}
        {p.aheadOfNext !== null ? box(pts(p.aheadOfNext), tr('ahead of {place}', { place: ordinal(p.place + 1) })) : null}
        {box(pts(p.leader.points), first ? tr('We lead') : tr('{team} lead', { team: shortTeam(p.leader.name) }))}
      </Row>
      <T v="12M" c="onDarkMuted">{dots(tr('{n} points scored', { n: p.scored }), tr('{n} conceded', { n: p.conceded }))}</T>
    </Card>
  );
}

export default function Standings() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const q = useApi<StandingsView>(`/members/me/standings${memberId ? `?memberId=${memberId}` : ''}`);
  const [table, setTable] = useState(false);
  return (
    <Page q={q} title={tr('Standings')} subtitle={q.data?.team ? dots(q.data.competition ?? q.data.team.name, q.data.team.season) : undefined}>
      {(d) => {
        const next = d.nextMatch;
        const last = d.lastMeeting;
        const wins = d.results?.filter((r) => r.scoreFor > r.scoreAgainst).length;
        const losses = d.results?.filter((r) => r.scoreFor < r.scoreAgainst).length;
        const top = d.scorers?.[0]?.points || 1;
        const lead = d.table?.[0];
        if (!d.team || (!d.position && !next && !d.results?.length)) return <StateView mode="empty" icon="trophy" title={tr('No league yet')} message={tr('Standings appear when your team plays in a league.')} />;
        const title = (text: string, right?: string) => <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{text}</T>{right ? <T v="13M" c="steel">{right}</T> : null}</Row>;
        const rival = next && d.table.find((t) => t.teamName === next.opponent);
        return (
          <>
            {d.position ? <Place p={d.position} name={d.team.name} /> : null}
            {d.table.length ? (
              <View style={{ gap: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{tr('League table')}</T><MoreLink label={table ? tr('Hide') : tr('Show')} onPress={() => setTable(!table)} /></Row>
                {table ? (
                  <ListCard>
                    {d.table.map((t) => (
                      <Row key={t.id} style={{ paddingVertical: 10 }}>
                        <T v="13B" c={t.isUs ? 'ink' : 'steel'} style={{ width: 20 }}>{t.place}</T>
                        <T v={t.isUs ? '14B' : '14S'} c={t.isUs ? 'ink' : 'navy'} flex>{t.isUs ? tr('Our team') : t.teamName}</T>
                        <T v="13M" c="steel">{t.drawn ? `${t.won}–${t.drawn}–${t.lost}` : `${t.won}–${t.lost}`}</T>
                        <T v="14B" style={{ width: 30, textAlign: 'right' }}>{t.points}</T>
                      </Row>
                    ))}
                  </ListCard>
                ) : null}
              </View>
            ) : null}

            {next ? (
              <View style={{ gap: 12 }}>
                {title(tr('Next match'), next.round ? tr('Round {n}', { n: next.round }) : undefined)}
                <Card r={22} gap={16}>
                  <Row gap={0}>
                    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}><Avatar name="Sportex Club" size={48} bg="blue" c="white" /><T v="14S">{tr('Our team')}</T></View>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                      <T v="13S" c="steel">{fmtDay(next.day)}</T>
                      <T v="24B">{fmtTime(next.startTime)}</T>
                      <T v="12M" c="steel" center>{dots(next.location.replace('Indoor ', ''), next.homeAway === 'HOME' ? tr('Home') : tr('Away'))}</T>
                    </View>
                    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}><Avatar name={shortTeam(next.opponent)} size={48} bg="redTint" c="red" /><T v="14S" center>{next.opponent}</T></View>
                  </Row>
                  {last ? (
                    <Row gap={10} style={{ backgroundColor: colors.bg, borderRadius: 14, padding: 12 }}>
                      <ResultTile us={last.scoreFor} them={last.scoreAgainst} />
                      <View style={{ flex: 1 }}>
                        <T v="12S" c="steel">{dots(tr('Last meeting'), fmtShort(last.day))}</T>
                        <T v="14S">{`${last.scoreFor > last.scoreAgainst ? tr('Won') : last.scoreFor < last.scoreAgainst ? tr('Lost') : tr('Drew')} ${last.scoreFor}–${last.scoreAgainst} ${last.homeAway === 'HOME' ? tr('at home') : tr('away')}`}</T>
                      </View>
                    </Row>
                  ) : null}
                  {rival && d.position && lead ? (
                    <T v="13M" c="steel">{tr('{team} are {place} on {n} pts. A win lifts us to {us}', { team: shortTeam(rival.teamName), place: ordinal(rival.place), n: rival.points, us: d.position.points + (d.pointsForWin ?? 2) })}</T>
                  ) : null}
                </Card>
              </View>
            ) : null}

            {d.results.length ? (
              <View style={{ gap: 12 }}>
                {title(tr('Recent results'), dots(tr('{n} W', { n: wins }), tr('{n} L', { n: losses })))}
                <ListCard>
                  {d.results.map((r) => (
                    <Row key={r.id} align="flex-start" style={{ paddingVertical: 14 }}>
                      <ResultTile us={r.scoreFor} them={r.scoreAgainst} />
                      <View style={{ flex: 1 }}>
                        <Row gap={8}><T v="15S" flex>{tr('vs {team}', { team: r.opponent })}</T><T v="15B">{`${r.scoreFor}–${r.scoreAgainst}`}</T></Row>
                        <T v="12M" c="steel">{dots(fmtDay(r.day), r.round ? tr('Round {n}', { n: r.round }) : null, r.homeAway === 'HOME' ? tr('Home') : tr('Away'))}</T>
                        {r.topScorer ? <T v="12S" c="ink">{tr('Top scorer: {name} {n}', { name: r.topScorer.name, n: r.topScorer.points })}</T> : null}
                        {r.note ? <T v="12M" c="steel">{r.note}</T> : null}
                      </View>
                    </Row>
                  ))}
                </ListCard>
              </View>
            ) : null}

            {d.scorers.length ? (
              <View style={{ gap: 12 }}>
                {title(tr('Top scorers'), d.gamesCounted === 1 ? tr('Last game') : tr('Last {n} games', { n: d.gamesCounted }))}
                <Card pad={0} gap={0} style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
                  {d.scorers.map((s, i) => {
                    const me = s.playerId === d.myPlayerId;
                    return (
                      <View key={s.playerId} style={{ paddingVertical: 10, gap: 6 }}>
                        <Row>
                          <T v="13B" c={me ? 'ink' : 'steel'} style={{ width: 20 }}>{i + 1}</T>
                          <Avatar name={s.name} size={32} bg={me ? 'blue' : 'tint'} c={me ? 'white' : 'ink'} />
                          <View style={{ flex: 1 }}><T v={me ? '14B' : '14S'}>{me && !memberId ? tr('{name} (you)', { name: s.name }) : s.name}</T>{s.position ? <T v="12M" c="steel">{s.position}</T> : null}</View>
                          <View style={{ alignItems: 'flex-end' }}><T v="15B">{s.points}</T><T v="11M" c="steel">{tr('{n} per game', { n: (s.points / Math.max(1, d.gamesCounted)).toFixed(1) })}</T></View>
                        </Row>
                        <Bar value={(100 * s.points) / top} c={me ? 'blue' : 'bar'} h={6} />
                      </View>
                    );
                  })}
                </Card>
              </View>
            ) : null}
          </>
        );
      }}
    </Page>
  );
}
