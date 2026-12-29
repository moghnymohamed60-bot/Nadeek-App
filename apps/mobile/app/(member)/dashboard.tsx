import { Avatar, Badge, Bar, Button, Card, colors, ListCard, MoreLink, Ring, Row, Section, StateView, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { ResultTile, shortTeam } from '@/components/result-tile';
import { ClockTile } from '@/components/session';
import { useApi } from '@/lib/api';
import { dayName, dots, fmtShort, monthName, monthShort, signed, ymdOf } from '@/lib/format';
import { go } from '@/lib/nav';
import type { DashboardView } from '@/types';

export default function Dashboard() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const who = memberId ? `?memberId=${memberId}` : '';
  const q = useApi<DashboardView>(`/members/me/dashboard${who}`);
  const sub = q.data?.team ? dots(q.data.team.name, tr('Season {season}', { season: q.data.team.season })) : undefined;
  return (
    <Page q={q} title={memberId ? tr('Dashboard') : tr('My dashboard')} subtitle={sub} gap={28} right={q.data?.player ? <Avatar name={q.data.player.fullName} size={44} /> : undefined}>
      {(d) => {
        if (!d.player || !d.team) {
          return <StateView mode="empty" icon="dashboard" title={tr('No team yet')} message={tr('Your stats appear here after you join a team.')} action={tr('Join a sport')} onAction={() => go('/register')} />;
        }
        const p = d.player;
        const games = [...d.games].slice(0, 6);
        const last5 = d.games.slice(0, 5);
        const points = last5.reduce((n, g) => n + g.points, 0);
        const assists = last5.reduce((n, g) => n + g.assists, 0);
        const joined = ymdOf(p.joinedAt);
        const fact = (value: string, label: string) => <View><T v="20B" c="onDark">{value}</T><T v="12M" c="onDarkMuted">{label}</T></View>;
        return (
          <>
            <Card bg="navy" r={24} gap={20}>
              <Row>
                <Avatar name={p.fullName} size={52} bg="blue" c="white" ring />
                <View style={{ flex: 1 }}>
                  <T v="20B" c="onDark">{p.fullName}</T>
                  <T v="13M" c="onDarkMuted">{dots(p.position, p.jerseyNumber ? `#${p.jerseyNumber}` : null, tr('since {month} {year}', { month: monthShort(joined.slice(0, 7)), year: joined.slice(0, 4) }))}</T>
                </View>
              </Row>
              <Row gap={20}>
                <Ring value={d.attendance.percent ?? 0}>
                  <T v="26B" c="onDark" style={{ lineHeight: 34 }}>{d.attendance.percent === null ? '–' : `${d.attendance.percent}%`}</T>
                  <T v="11S" c="onDarkMuted">{tr('Attendance')}</T>
                </Ring>
                <View style={{ flex: 1, gap: 12 }}>
                  {fact(String(d.attendance.attended), tr('Sessions this season'))}
                  {fact(d.averageRating === null ? '–' : `${d.averageRating}%`, tr('Average match rating'))}
                  {d.progress && d.progress.ratingChange !== null ? fact(tr('{n} pts', { n: signed(d.progress.ratingChange) }), tr('Rating vs {month}', { month: monthName(d.progress.previousMonth) })) : null}
                </View>
              </Row>
              <Row gap={10}>
                <Tap onPress={() => go(`/standings${who}`)} label={tr('Standings')} style={{ flex: 1, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}><T v="15S" c="onDark">{tr('Standings')}</T></Tap>
                <Tap onPress={() => go('/schedule')} label={tr('Full schedule')} style={{ flex: 1, height: 46, borderRadius: 14, backgroundColor: colors.onDark, alignItems: 'center', justifyContent: 'center' }}><T v="15S">{tr('Full schedule')}</T></Tap>
              </Row>
            </Card>

            {d.upNext.length ? (
              <View style={{ gap: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{tr('Up next')}</T><MoreLink label={tr('See week')} onPress={() => go('/schedule')} /></Row>
                <ListCard>
                  {d.upNext.map((s) => {
                    const day = ymdOf(s.startTime);
                    return (
                      <Tap key={s.id} onPress={() => go(`/schedule?day=${day}`)} label={s.title}>
                        <Row gap={14} style={{ paddingVertical: 14 }}>
                          <ClockTile at={s.startTime} size={54} />
                          <View style={{ flex: 1 }}><T v="15S">{s.title}</T><T v="12M" c="steel">{dots(s.location, dayName(day))}</T></View>
                        </Row>
                      </Tap>
                    );
                  })}
                </ListCard>
              </View>
            ) : null}

            {games.length ? (
              <Card>
                <Row align="flex-start">
                  <View style={{ flex: 1 }}>
                    <T v="18B" accessibilityRole="header">{tr('Rating per match')}</T>
                    <T v="12M" c="steel">{games.length === 1 ? tr('Last match') : tr('Last {n} matches', { n: games.length })}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}><T v="22B" c="ink">{`${d.averageRating}%`}</T><T v="12M" c="steel">{tr('average')}</T></View>
                </Row>
                <Row gap={8} align="flex-end">
                  {[...games].reverse().map((g, i, all) => (
                    <View key={g.matchId} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${g.opponent}, ${g.ratingPercent}%`}>
                      <T v="12S" c="steel">{`${g.ratingPercent}%`}</T>
                      <View style={{ width: '100%', height: Math.max(12, (g.ratingPercent - 50) * 2.6), borderRadius: 8, backgroundColor: i === all.length - 1 ? colors.blue : colors.bar }} />
                      <T v="11M" c="steel" numberOfLines={1}>{shortTeam(g.opponent)}</T>
                      <T v="11M" c="muted">{fmtShort(g.day)}</T>
                    </View>
                  ))}
                </Row>
              </Card>
            ) : null}

            {d.progress?.skills.length ? (
              <Card>
                <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{tr('Skills this month')}</T><T v="12M" c="steel">{tr('vs {month}', { month: monthName(d.progress.previousMonth) })}</T></Row>
                {d.progress.skills.map((s) => (
                  <View key={s.name} style={{ gap: 6 }}>
                    <Row gap={8}>
                      <T v="14S" flex>{tr(s.name)}</T>
                      {s.change ? <Badge label={signed(s.change)} bg={s.change > 0 ? 'greenTint' : 'redTint'} c={s.change > 0 ? 'green' : 'red'} /> : null}
                      <T v="14B" style={{ minWidth: 38, textAlign: 'right' }}>{`${s.value}%`}</T>
                    </Row>
                    <Bar value={s.value} />
                  </View>
                ))}
              </Card>
            ) : null}

            {d.feedback ? (
              <Card bg="tint" gap={12}>
                <T v="16S">{`“${d.feedback.comment}”`}</T>
                <Row gap={10}>
                  <Avatar name={d.feedback.coachName} size={32} bg="white" />
                  <T v="13S" c="steel">{dots(tr('Coach {name}', { name: d.feedback.coachName }), fmtShort(d.feedback.day))}</T>
                </Row>
              </Card>
            ) : null}

            {d.sessionRatings.length ? (
              <Section title={tr('Rated sessions')} big>
                <ListCard>
                  {d.sessionRatings.map((s, i) => (
                    <Row key={i} style={{ paddingVertical: 12 }}><View style={{ flex: 1 }}><T v="14S">{s.title}</T><T v="12M" c="steel">{fmtShort(s.day)}</T></View><T v="15B" c="ink">{`${Math.round(s.rating)}%`}</T></Row>
                  ))}
                </ListCard>
              </Section>
            ) : null}

            {last5.length ? (
              <Card gap={0}>
                <View style={{ paddingBottom: 8 }}>
                  <T v="18B" accessibilityRole="header">{last5.length === 5 ? tr('Last 5 games') : tr('Last games')}</T>
                  <T v="12M" c="steel">{dots(tr('{n} points', { n: points }), tr('{n} assists', { n: assists }), tr('{n} per game', { n: Math.round((points + assists) / last5.length) }))}</T>
                </View>
                {last5.map((g, i) => (
                  <Row key={g.matchId} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: colors.line }}>
                    <ResultTile us={g.scoreFor} them={g.scoreAgainst} />
                    <View style={{ flex: 1 }}><T v="14S">{tr('vs {team}', { team: shortTeam(g.opponent) })}{`  ${g.scoreFor}–${g.scoreAgainst}`}</T><T v="12M" c="steel">{fmtShort(g.day)}</T></View>
                    <View style={{ alignItems: 'flex-end' }}><T v="14B">{tr('{n} pts', { n: g.points })}</T><T v="12M" c="steel">{tr('{n} ast', { n: g.assists })}</T></View>
                  </Row>
                ))}
              </Card>
            ) : null}

            {d.attendance.total ? (
              <Card gap={12}>
                <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{tr('Attendance')}</T><T v="12M" c="steel">{tr('{a} of {b} sessions', { a: d.attendance.attended, b: d.attendance.total })}</T></Row>
                {d.attendance.months.map((m) => (
                  <Row key={m.month}>
                    <T v="13S" c="steel" style={{ width: 36 }}>{monthShort(m.month)}</T>
                    <View style={{ flex: 1 }}><Bar value={m.total ? (100 * m.attended) / m.total : 0} /></View>
                    <T v="13S" style={{ width: 44, textAlign: 'right' }}>{`${m.attended}/${m.total}`}</T>
                  </Row>
                ))}
              </Card>
            ) : null}
            {!games.length && !d.attendance.total ? <Button kind="secondary" label={tr('Open my schedule')} onPress={() => go('/schedule')} /> : null}
          </>
        );
      }}
    </Page>
  );
}
