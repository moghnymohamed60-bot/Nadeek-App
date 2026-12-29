import { Badge, Button, Card, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { DayStrip } from '@/components/day-strip';
import { Page } from '@/components/page';
import { KIND, when } from '@/components/session';
import { useApi } from '@/lib/api';
import { useTeamPath } from '@/lib/coach';
import { addDays, dots, fmtDay, fmtSpan } from '@/lib/format';
import { go } from '@/lib/nav';
import type { CoachPlan, PlanItem } from '@/types';

function Item({ s, players, today }: { s: PlanItem; players: number; today: string }) {
  const k = KIND[s.kind];
  // A match opens its result. A session opens its attendance from the day it takes place.
  const href = s.kind === 'MATCH' ? `/coach/matches/${s.id}` : s.kind !== 'REST' && s.day <= today && s.day >= addDays(today, -14) ? `/coach/attendance?sessionId=${s.id}` : null;
  const place = s.kind === 'REST' ? tr('No team training') : s.location;
  const card = (
    <Card pad={16} gap={6}>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Badge label={tr(k.short)} bg={k.bg} c={k.c} />
        <T v="12S" c="steel">{s.kind === 'REST' ? '—' : when({ ...s, endTime: s.endTime ?? s.startTime })}</T>
        {s.kind === 'REST' ? null : <T v="12M" c="steel">{players === 1 ? tr('1 player') : tr('{n} players', { n: players })}</T>}
      </Row>
      <T v="16B">{s.title}</T>
      <T v="13M" c="steel">{dots(place, s.notes ?? s.drills.join(', '))}</T>
    </Card>
  );
  return href ? <Tap onPress={() => go(href)} label={`${s.title}, ${fmtDay(s.day)}`} testID={`plan-${s.title}`}>{card}</Tap> : card;
}

export default function Plan() {
  const path = useTeamPath();
  const [from, setFrom] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const q = useApi<CoachPlan>(path(from ? `/coach/plan?from=${from}` : '/coach/plan'));
  const d = q.data;
  return (
    <Page q={q} noBack big title={tr('Training plan')} subtitle={d ? dots(d.team.name, fmtSpan(d.from, d.to)) : undefined} gap={20}>
      {(p) => {
        const days = Array.from({ length: 7 }, (_, i) => addDays(p.from, i));
        const shown = day ? [day] : days.filter((x) => p.items.some((s) => s.day === x));
        const target = day && day >= p.today ? day : p.today >= p.from && p.today <= p.to ? p.today : p.from > p.today ? p.from : p.today;
        return (
          <>
            <DayStrip days={days} selected={day} onSelect={(x) => setDay(x === day ? null : x)} onWeek={(step) => { setDay(null); setFrom(addDays(p.from, 7 * step)); }} />
            <Button icon="plus" label={tr('Add session')} onPress={() => go(`/coach/sessions/new?date=${target}`)} testID="add-session" />
            {shown.map((x) => {
              const items = p.items.filter((s) => s.day === x);
              return (
                <View key={x} style={{ gap: 8 }}>
                  <T v="13B" c="steel" accessibilityRole="header">{fmtDay(x)}</T>
                  {items.map((s) => <Item key={s.id} s={s} players={p.players} today={p.today} />)}
                  {items.length ? null : <T v="14M" c="steel">{tr('Nothing planned on this day')}</T>}
                </View>
              );
            })}
            {shown.length ? null : <StateView mode="empty" icon="calendar" title={tr('Nothing planned this week')} message={tr('Add a session and your players see it in their schedule.')} />}
          </>
        );
      }}
    </Page>
  );
}
