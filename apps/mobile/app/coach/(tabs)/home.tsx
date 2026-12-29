import { Badge, Card, colors, ConfirmDialog, Fact, Icon, IconName, IconTile, ListCard, ListRow, Row, Section, Sheet, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { Photo } from '@/components/photo';
import { useApi } from '@/lib/api';
import { chooseTeam, startsIn, useTeamPath } from '@/lib/coach';
import { dayParts, dots, fmtDay, fmtLong, fmtRange, fmtShort, fmtTime, ordinal, ymdOf } from '@/lib/format';
import { go } from '@/lib/nav';
import { logOut } from '@/lib/session';
import type { CoachHome, CoachTeam, List } from '@/types';

function startText(start: string) {
  const s = startsIn(start);
  if (!s) return fmtDay(ymdOf(start));
  return s.unit === 'now' ? tr('on now') : s.unit === 'min' ? tr('in {n} min', { n: s.n }) : tr('in {n} h', { n: s.n });
}

export default function Home() {
  const path = useTeamPath();
  const q = useApi<CoachHome>(path('/coach/home'));
  const teams = useApi<List<CoachTeam>>('/coach/teams');
  const [sheet, setSheet] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const many = (teams.data?.items.length ?? 0) > 1;
  const round = { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' } as const;
  const quick: [IconName, string, string][] = [
    ['calendar', tr('Training plan'), '/coach/plan'],
    ['clipboard', tr('Attendance'), '/coach/attendance'],
    ['family', tr('My players'), '/coach/players'],
    ['trophy', tr('Match results'), '/coach/results'],
  ];
  return (
    <Page q={q} noBack gap={20}>
      {(d) => {
        const s = d.nextSession;
        const today = s && ymdOf(s.startTime) === d.today;
        const stat = (n: number, label: string) => (
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}><T v="20B" c="white">{n}</T><T v="12M" c="onDarkMuted">{label}</T></View>
        );
        const { attention: a } = d;
        const role = tr('Coach  •  {team}', { team: d.team.name });
        return (
          <>
            <Row gap={12}>
              <Photo name={d.coachName} size={48} bg="blue" c="white" />
              <Tap style={{ flex: 1, minHeight: 48, justifyContent: 'center' }} onPress={many ? () => setSheet(true) : undefined} accessibilityRole={many ? 'button' : 'text'} label={many ? tr('{name}. Change team', { name: `${d.coachName}, ${d.team.name}` }) : `${d.coachName}, ${d.team.name}`} testID="team">
                <T v="20B" numberOfLines={1}>{d.coachName}</T>
                <T v="13M" c={many ? 'ink' : 'steel'} numberOfLines={1}>{many ? `${role}  ▾` : role}</T>
              </Tap>
              <Tap onPress={() => go('/notifications')} label={d.unread ? tr('Notifications, {n} unread', { n: d.unread }) : tr('Notifications')} style={round} testID="bell">
                <Icon name="bell" size={20} c="navy" />
                {d.unread ? <View style={{ position: 'absolute', top: 9, end: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.blue }} /> : null}
              </Tap>
              <Tap onPress={() => setLeaving(true)} label={tr('Log out')} style={round} testID="logout"><Icon name="logout" size={20} c="navy" /></Tap>
            </Row>
            <T v="13S" c="steel">{fmtLong(d.today)}</T>

            <Card bg="navy" r={22} gap={12}>
              {s ? (
                <>
                  <Badge label={tr('Next session  •  {when}', { when: startText(s.startTime) })} bg="lime" c="navy" />
                  <View><T v="22B" c="white">{s.title}</T><T v="13M" c="onDarkMuted">{dots(fmtRange(s.startTime, s.endTime), s.location)}</T></View>
                </>
              ) : <T v="20B" c="white">{tr('No sessions planned')}</T>}
              <Row gap={8} align="stretch">{stat(d.players.total, tr('Players'))}{stat(d.players.cleared, tr('Cleared'))}{stat(d.players.onHold, tr('Medical hold'))}</Row>
              <Tap onPress={() => go(today ? `/coach/attendance?sessionId=${s.id}` : '/coach/attendance')} label={tr('Take attendance')} testID="take-attendance"
                style={{ height: 52, borderRadius: 14, backgroundColor: colors.white, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="clipboard" size={20} c="navy" /><T v="16B">{tr('Take attendance')}</T>
              </Tap>
            </Card>

            <Row gap={8} align="flex-start">
              {quick.map(([icon, label, href]) => (
                <Tap key={href} onPress={() => go(href)} label={label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <IconTile name={icon} size={56} r={16} icon={24} /><T v="12S" center>{label}</T>
                </Tap>
              ))}
            </Row>

            <Section big title={tr('This week')} more={tr('Full plan')} onMore={() => go('/coach/plan')}>
              <ListCard>
                <Fact label={tr('Attendance this week')} value={d.attendanceThisWeek === null ? tr('Not taken yet') : `${d.attendanceThisWeek}%`} />
                <Fact label={tr('Next match')} value={d.nextMatch ? dots(fmtDay(d.nextMatch.day), tr('vs {team}', { team: d.nextMatch.opponent })) : tr('None planned')} />
                {d.position ? <Fact label={tr('League position')} value={dots(tr('{place} of {n}', { place: ordinal(d.position.place), n: d.position.teams }), tr('{n} pts', { n: d.position.points }))} /> : null}
              </ListCard>
            </Section>

            {a.holds.length || a.resultDue ? (
              <Section big title={tr('Needs your attention')}>
                <ListCard>
                  {a.holds.map((h) => (
                    <ListRow key={h.playerId} icon="alert" iconBg="redTint" iconColor="red" title={tr('{name} is on medical hold', { name: h.fullName })} subtitle={dots(h.byDoctor ? tr('Doctor update') : tr('Waiting for the doctor'), fmtShort(h.since), tr('Excused from training'))} onPress={() => go(`/coach/players/${h.playerId}`)} />
                  ))}
                  {a.resultDue ? (
                    <ListRow icon="trophy" title={tr('Record {day}’s result', { day: dayParts(ymdOf(a.resultDue.startTime)).weekday })} subtitle={dots(a.resultDue.opponent, `${fmtDay(ymdOf(a.resultDue.startTime))}, ${fmtTime(a.resultDue.startTime)}`)} onPress={() => go(`/coach/matches/${a.resultDue!.matchId}`)} testID="result-due" />
                  ) : null}
                </ListCard>
              </Section>
            ) : null}

            <Sheet visible={sheet} onClose={() => setSheet(false)} title={tr('My teams')}>
              {teams.data?.items.map((t) => (
                <ListRow key={t.id} title={t.name} chevron={false} right={t.id === d.team.id ? <Icon name="check" size={20} c="ink" /> : null} onPress={() => { chooseTeam(t.id); setSheet(false); }} />
              ))}
            </Sheet>
            <ConfirmDialog visible={leaving} title={tr('Log out?')} message={tr('You will need your email and password to log in again.')} safe={tr('Cancel')} action={tr('Log out')} onClose={() => setLeaving(false)} onConfirm={() => void logOut()} />
          </>
        );
      }}
    </Page>
  );
}
