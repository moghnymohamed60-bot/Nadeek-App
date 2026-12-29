import { Avatar, Button, Card, ListCard, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { ResultTile, shortTeam } from '@/components/result-tile';
import { useApi } from '@/lib/api';
import { useTeamPath } from '@/lib/coach';
import { dots, fmtDay, fmtShort, fmtTime, ordinal, signed } from '@/lib/format';
import { go } from '@/lib/nav';
import type { StandingsView } from '@/types';

export default function Results() {
  const path = useTeamPath();
  const q = useApi<StandingsView>(path('/coach/results'));
  const side = (homeAway: string) => (homeAway === 'HOME' ? tr('Home') : tr('Away'));
  return (
    <Page q={q} noBack big title={tr('Match results')} subtitle={q.data ? dots(q.data.competition || q.data.team?.name, q.data.team?.season) : undefined} gap={20}>
      {(d) => {
        const p = d.position;
        const next = d.nextMatch;
        const stat = (value: string, label: string, lime?: boolean) => <View style={{ flex: 1 }}><T v="22B" c={lime ? 'lime' : 'white'}>{value}</T><T v="12M" c="onDarkMuted">{label}</T></View>;
        const head = (text: string, right?: string) => <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{text}</T>{right ? <T v="14S" c="ink">{right}</T> : null}</Row>;
        return (
          <>
            {p ? (
              <Card bg="navy" r={22}>
                <Row gap={8}>
                  {stat(ordinal(p.place), tr('of {n} teams', { n: p.teams }), true)}
                  {p.drawn ? stat(`${p.won}–${p.drawn}–${p.lost}`, tr('Won–drawn–lost')) : stat(`${p.won}–${p.lost}`, tr('Won–lost'))}
                  {stat(String(p.points), tr('Points'))}
                  {stat(signed(p.difference), tr('Point diff'))}
                </Row>
              </Card>
            ) : null}
            {next ? (
              <>
                {head(tr('Next match'), next.round ? tr('Round {n}', { n: next.round }) : undefined)}
                <Card pad={18}>
                  <T v="13M" c="steel">{dots(fmtDay(next.day), fmtTime(next.startTime), next.location, side(next.homeAway))}</T>
                  <Row gap={10}>
                    <Row gap={10} style={{ flex: 1 }}><Avatar name="Sportex Club" bg="blue" c="white" /><T v="15B" flex>{tr('Our team')}</T></Row>
                    <T v="13B" c="steel">{tr('vs')}</T>
                    <Row gap={10} style={{ flex: 1 }}><T v="15B" flex style={{ textAlign: 'right' }}>{next.opponent}</T><Avatar name={shortTeam(next.opponent)} bg="redTint" c="red" /></Row>
                  </Row>
                  <Button icon="trophy" label={tr('Record result')} onPress={() => go(`/coach/matches/${next.id}`)} testID="record-result" />
                </Card>
              </>
            ) : null}
            {d.results.length ? (
              <>
                {head(tr('Recent results'))}
                <ListCard>
                  {d.results.map((r) => (
                    <Tap key={r.id} onPress={() => go(`/coach/matches/${r.id}`)} label={tr('Correct the result vs {team}', { team: r.opponent })}>
                      <Row gap={12} style={{ minHeight: 62 }}>
                        <ResultTile us={r.scoreFor} them={r.scoreAgainst} />
                        <View style={{ flex: 1 }}><T v="14S">{tr('vs {team}', { team: r.opponent })}</T><T v="12M" c="steel">{dots(fmtShort(r.day), side(r.homeAway))}</T></View>
                        <T v="15B">{`${r.scoreFor}–${r.scoreAgainst}`}</T>
                      </Row>
                    </Tap>
                  ))}
                </ListCard>
              </>
            ) : null}
            {!next && !d.results.length ? <StateView mode="empty" icon="trophy" title={tr('No matches yet')} message={tr('Add a match in the training plan and record its result here.')} action={tr('Add a match')} onAction={() => go('/coach/sessions/new?type=MATCH')} /> : null}
          </>
        );
      }}
    </Page>
  );
}
