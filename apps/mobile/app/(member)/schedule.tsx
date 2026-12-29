import { Badge, Button, Card, colors, Icon, Row, Screen, StateView, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Load } from '@/components/page';
import { KIND, when } from '@/components/session';
import { DayStrip } from '@/components/day-strip';
import { useApi } from '@/lib/api';
import { addDays, dayParts, dots, fmtLong, fmtSpan, fmtTime, weekStart, ymdOf } from '@/lib/format';
import { back } from '@/lib/nav';
import type { ScheduleView, SessionItem } from '@/types';

/** The steps of one session: the start, its drills in order, and the end. */
function steps(s: SessionItem): [string, string][] {
  const start = new Date(s.startTime).getTime();
  const at = (minutes: number) => fmtTime(new Date(start + minutes * 60_000)).split(' ')[0]!;
  if (s.kind === 'MATCH') {
    return [[at(-60), tr('Arrive in club match kit')], [at(-45), tr('Warm-up')], [at(0), tr('Match')], [tr('After'), tr('Cool-down and review')]];
  }
  const length = (new Date(s.endTime).getTime() - start) / 60_000 / Math.max(1, s.drills.length);
  return s.drills.map((d, i) => [at(Math.round((i * length) / 5) * 5), d]);
}

export default function Schedule() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  const today = ymdOf(new Date());
  const [picked, setPicked] = useState<string | null>(day ?? null);
  const [from, setFrom] = useState(weekStart(day ?? today));
  const q = useApi<ScheduleView>(`/members/me/schedule?from=${from}&to=${addDays(from, 6)}`);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));

  const open = (d: string) => {
    setFrom(weekStart(d));
    setPicked(d);
  };
  const leave = () => (picked && !day ? setPicked(null) : back());
  const team = q.data?.teams.join(', ') || undefined;

  if (picked) {
    const items = q.data?.items.filter((s) => s.day === picked) ?? [];
    const switcher = (d: string, before: boolean) => (
      <Tap onPress={() => open(d)} label={fmtLong(d)} style={{ flex: 1, height: 44, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
        <T v="14S" c="ink">{before ? `‹  ${dayParts(d).weekdayShort} ${dayParts(d).date}` : `${dayParts(d).weekdayShort} ${dayParts(d).date}  ›`}</T>
      </Tap>
    );
    return (
      <Screen title={fmtLong(picked)} subtitle={team} onBack={leave} onRefresh={() => void q.refetch()}>
        <Row gap={8}>{switcher(addDays(picked, -1), true)}{switcher(addDays(picked, 1), false)}</Row>
        <Load q={q}>
          {() => (
            <>
              {items.map((s) => (
                <Card key={s.id} bg="navy" r={22} gap={16}>
                  <View style={{ gap: 6 }}>
                    <Badge label={tr(KIND[s.kind].label)} bg="limeTint" c="limeDark" />
                    <T v="22B" c="onDark">{s.title}</T>
                    {s.competition ? <T v="13S" c="lime">{s.competition}</T> : null}
                    <Row gap={8}><Icon name="clock" size={16} c="onDark" /><T v="13M" c="onDark">{s.kind === 'REST' ? when(s) : dots(when(s), s.location)}</T></Row>
                    {s.playerNames.length ? <T v="13S" c="lime">{s.playerNames.join(', ')}</T> : null}
                    {s.notes ? <T v="13M" c="onDarkMuted">{s.notes}</T> : null}
                  </View>
                  {steps(s).length ? (
                    <View>
                      <T v="13B" c="onDarkMuted">{tr('Session plan')}</T>
                      {steps(s).map(([time, text], i, all) => (
                        <Row key={i} align="stretch">
                          <T v="13B" c="lime" style={{ width: 48, paddingTop: 11 }}>{time}</T>
                          <View style={{ alignItems: 'center', width: 10 }}>
                            <View style={{ width: 2, height: 17, backgroundColor: i ? 'rgba(244,247,251,0.25)' : 'transparent' }} />
                            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime }} />
                            <View style={{ width: 2, flex: 1, backgroundColor: i < all.length - 1 ? 'rgba(244,247,251,0.25)' : 'transparent' }} />
                          </View>
                          <T v="15S" c="onDark" flex style={{ paddingVertical: 10 }}>{text}</T>
                        </Row>
                      ))}
                    </View>
                  ) : null}
                </Card>
              ))}
              {!items.length ? <StateView mode="empty" icon="calendar" title={tr('Nothing planned')} message={tr('There is no training or match on this day.')} /> : items.some((s) => s.kind === 'GYM' || s.kind === 'REST') ? null : (
                <Row gap={8} style={{ paddingHorizontal: 4 }}><Icon name="gym" size={16} c="steel" /><T v="13M" c="steel">{tr('No gym session on this day')}</T></Row>
              )}
            </>
          )}
        </Load>
      </Screen>
    );
  }

  return (
    <Screen title={tr('My schedule')} subtitle={dots(team, fmtSpan(from, addDays(from, 6)))} onBack={back} onRefresh={() => void q.refetch()}>
      <DayStrip days={days} selected={days.includes(today) ? today : null} onSelect={open} onWeek={(n) => setFrom(addDays(from, n * 7))} marks={(d) => (q.data?.items ?? []).filter((s) => s.day === d).map((s) => colors[KIND[s.kind].bar])} />
      <Load q={q}>
        {({ items }) => {
          const totals = (['COURT', 'GYM', 'MATCH', 'REST'] as const).map((k) => [k, items.filter((s) => s.kind === k).length] as const).filter(([, n]) => n);
          if (!items.length) return <StateView mode="empty" icon="calendar" title={tr('Nothing planned this week')} message={tr('Sessions appear here as soon as your coach adds them.')} />;
          return (
            <>
              <Row gap={8} style={{ flexWrap: 'wrap' }}>
                {totals.map(([k, n]) => (
                  <Row key={k} gap={6} style={{ backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[KIND[k].bar] }} />
                    <T v="13S">{`${n} ${tr(KIND[k].short).toLowerCase()}`}</T>
                  </Row>
                ))}
              </Row>
              {days.map((d) => {
                const list = items.filter((s) => s.day === d);
                if (!list.length) return null;
                const x = dayParts(d);
                const now = d === today;
                return (
                  <Row key={d} gap={14} align="flex-start">
                    <View style={{ width: 40, alignItems: 'center' }}>
                      <T v="12S" c={now ? 'ink' : 'steel'}>{x.weekdayShort}</T>
                      <T v="20B" c={now ? 'ink' : 'navy'}>{x.date}</T>
                    </View>
                    <View style={{ flex: 1, gap: 10 }}>
                      {list.map((s) => (
                        <Tap key={s.id} onPress={() => open(s.day)} label={`${s.title}, ${when(s)}`} testID="session">
                          <Card pad={0} r={16} gap={0} style={{ flexDirection: 'row', overflow: 'hidden' }}>
                            <View style={{ width: 5, backgroundColor: colors[KIND[s.kind].bar] }} />
                            <View style={{ flex: 1, padding: 14, gap: 4 }}>
                              <T v="15B">{s.kind === 'MATCH' ? tr('Match day: {title}', { title: s.title }) : s.title}</T>
                              <T v="12M" c="steel">{s.kind === 'REST' ? when(s) : dots(when(s), s.location)}</T>
                              {s.playerNames.length ? <T v="12S" c="ink">{s.playerNames.join(', ')}</T> : null}
                              {s.competition ? <T v="12S" c="limeDark">{s.competition}</T> : null}
                              {s.notes ?? s.drills.length ? <T v="12M" c="muted">{s.notes ?? s.drills.join(', ')}</T> : null}
                            </View>
                          </Card>
                        </Tap>
                      ))}
                    </View>
                  </Row>
                );
              })}
              {from !== weekStart(today) ? <Button small kind="secondary" label={tr('Back to this week')} onPress={() => setFrom(weekStart(today))} /> : null}
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
