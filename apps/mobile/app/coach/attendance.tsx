import { Badge, Button, Card, colors, Icon, ListRow, Row, Sheet, StateView, SuccessScreen, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { api, useApi, useSend } from '@/lib/api';
import { useTeamPath } from '@/lib/coach';
import { dots, fmtDay, fmtTime } from '@/lib/format';
import { finish } from '@/lib/nav';
import type { AttendanceView, Mark } from '@/types';

export default function Attendance() {
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const path = useTeamPath();
  const [chosen, setChosen] = useState(params.sessionId);
  const q = useApi<AttendanceView>(path(chosen ? `/coach/attendance?sessionId=${chosen}` : '/coach/attendance'));
  // Only what the coach changed. Everything else shows what is saved.
  const [edits, setEdits] = useState<Record<string, Mark>>({});
  const [open, setOpen] = useState(false);
  const d = q.data;
  const markOf = (p: AttendanceView['players'][number]) => edits[p.playerId] ?? p.status;
  const send = useSend(
    () => api.post<{ title: string; day: string; attended: number; absent: number; excused: number }>(`/coach/sessions/${d!.sessionId}/attendance`, {
      marks: d!.players.flatMap((p) => { const status = markOf(p); return status ? [{ playerId: p.playerId, status }] : []; }),
    }),
  );
  if (send.data) {
    const r = send.data;
    return (
      <SuccessScreen
        title={tr('Attendance saved')}
        subtitle={r.absent ? tr('Absent players were notified. The attendance report is updated.') : tr('The attendance report is updated.')}
        cardTitle={r.title}
        cardLines={[dots(fmtDay(r.day), tr('{n} attended', { n: r.attended }), r.absent > 0 && tr('{n} absent', { n: r.absent }), r.excused > 0 && tr('{n} excused (medical)', { n: r.excused }))]}
        primary={tr('Back to home')}
        onPrimary={() => finish('/coach/home')}
      />
    );
  }
  const left = d?.players.filter((p) => !markOf(p)).length ?? 0;
  const name = (s: AttendanceView['sessions'][number]) => dots(`${fmtDay(s.day)}, ${fmtTime(s.startTime)}`, s.title);
  return (
    <Page
      q={q}
      title={tr('Record attendance')}
      subtitle={tr('Mark each player, or mark everyone at once, then save')}
      gap={12}
      footer={d?.sessionId && d.players.length ? (
        <>
          <ErrorLine error={send.error} />
          {left ? <T v="12M" c="steel" center>{left === 1 ? tr('1 player is not marked yet') : tr('{n} players are not marked yet', { n: left })}</T> : null}
          <Button label={tr('Save attendance & notify absent players')} small disabled={!!left} loading={send.isPending} onPress={() => send.mutate(undefined)} testID="save-attendance" />
        </>
      ) : null}
    >
      {(v) => {
        const current = v.sessions.find((s) => s.id === v.sessionId);
        if (!current) return <StateView mode="empty" icon="clipboard" title={tr('No sessions to mark')} message={tr('Sessions appear here on the day they take place.')} />;
        const n = (...marks: Mark[]) => v.players.filter((p) => marks.includes(markOf(p)!)).length;
        const choice = (p: AttendanceView['players'][number], status: 'PRESENT' | 'ABSENT', label: string) => {
          const m = markOf(p);
          const on = m === status || (status === 'PRESENT' && m === 'LATE');
          const color = status === 'PRESENT' ? colors.blue : colors.red;
          return (
            <Tap onPress={() => setEdits((e) => ({ ...e, [p.playerId]: status }))} label={`${p.fullName}: ${label}`} accessibilityRole="radio" accessibilityState={{ checked: on }} testID={`${status}-${p.jerseyNumber}`}
              style={{ height: 44, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: on ? color : colors.border, backgroundColor: on ? color : colors.white, justifyContent: 'center' }}>
              <T v="12S" c={on ? 'white' : 'steel'}>{label}</T>
            </Tap>
          );
        };
        return (
          <>
            <Tap onPress={() => setOpen(true)} label={tr('Session: {name}. Change', { name: name(current) })} testID="session-picker"
              style={{ minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="14S" flex>{name(current)}</T><T v="14M" c="steel">▾</T>
            </Tap>
            <Button small kind="secondary" label={tr('Mark all as attended')} onPress={() => setEdits(Object.fromEntries(v.players.filter((p) => !p.onHold).map((p) => [p.playerId, 'PRESENT' as const])))} testID="mark-all" />
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Badge label={tr('{n} attended', { n: n('PRESENT', 'LATE') })} bg="limeTint" c="limeDark" />
              <Badge label={tr('{n} absent', { n: n('ABSENT') })} bg="redTint" c="red" />
              <Badge label={tr('{n} excused (medical)', { n: n('EXCUSED') })} bg="amberTint" c="amber" />
            </Row>
            {v.players.map((p) => (
              <Card key={p.playerId} pad={11} r={16}>
                <Row gap={10}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><T v="12S" c="ink">{p.jerseyNumber ?? '–'}</T></View>
                  <View style={{ flex: 1 }}>
                    <T v="14S">{p.fullName}</T>
                    <Row gap={6}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.onHold ? colors.amberBorder : colors.lime }} /><T v="12M" c="steel">{p.onHold ? tr('Medical hold') : tr('Cleared to train')}</T></Row>
                  </View>
                  {p.onHold ? <Badge label={tr('Excused (medical)')} bg="amberTint" c="amber" /> : <Row gap={6}>{choice(p, 'PRESENT', tr('Attended'))}{choice(p, 'ABSENT', tr('Absent'))}</Row>}
                </Row>
              </Card>
            ))}
            {v.players.length ? null : <StateView mode="empty" icon="family" title={tr('No players yet')} />}
            <Sheet visible={open} onClose={() => setOpen(false)} title={tr('Choose a session')}>
              {v.sessions.map((s) => (
                <ListRow key={s.id} title={s.title} subtitle={dots(fmtDay(s.day), fmtTime(s.startTime), s.saved ? tr('Saved') : tr('Not marked yet'))} chevron={false} right={s.id === v.sessionId ? <Icon name="check" size={20} c="ink" /> : null}
                  onPress={() => { setEdits({}); setChosen(s.id); setOpen(false); }} />
              ))}
            </Sheet>
          </>
        );
      }}
    </Page>
  );
}
