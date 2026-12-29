import { CreateSessionSchema } from '@sportex/shared';
import { Badge, Button, Card, Icon, Input, PickField, Pill, Row, Screen, Sheet, SuccessScreen, T, Tap, Toggle, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { DateField } from '@/components/date-field';
import { ErrorLine } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { api, useApi, useSend } from '@/lib/api';
import { useTeamPath } from '@/lib/coach';
import { dots, fmtDay, fmtHour, fmtRange, ymdOf } from '@/lib/format';
import { back, finish } from '@/lib/nav';
import type { CoachPlayers, SessionKind } from '@/types';

const TIMES = Array.from({ length: 65 }, (_, i) => `${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
const clock = (t: string) => fmtHour(Number(t.slice(0, 2)), Number(t.slice(3)));
const plus = (t: string, min: number) => {
  const n = Math.min(23 * 60 + 59, Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + min);
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};

export default function NewSession() {
  const p = useLocalSearchParams<{ date?: string; type?: SessionKind }>();
  const path = useTeamPath();
  const team = useApi<CoachPlayers>(path('/coach/players'));
  const today = ymdOf(new Date());
  const [type, setType] = useState<SessionKind>(p.type ?? 'COURT');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(p.date && p.date >= today ? p.date : today);
  const [start, setStart] = useState('17:00');
  const [end, setEnd] = useState('18:30');
  const [place, setPlace] = useState('');
  const [side, setSide] = useState<'HOME' | 'AWAY'>('HOME');
  const [drills, setDrills] = useState<string[]>([]);
  const [drill, setDrill] = useState('');
  const [notify, setNotify] = useState(true);
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [tried, setTried] = useState(false);
  const rest = type === 'REST';
  const match = type === 'MATCH';

  const input = {
    type, date, drills: match || rest ? [] : drills, notify, homeAway: side,
    title: title.trim() || (rest ? tr('Rest day') : ''),
    startTime: start,
    endTime: match ? plus(start, 120) : end,
    location: rest ? tr('Club') : place,
  };
  const check = CreateSessionSchema.safeParse(input);
  const problem = (field: string) => { const i = tried && !check.success && check.error.issues.find((x) => x.path[0] === field); return i ? tr(i.message) : null; };
  const send = useSend(() => api.post<{ title: string; day: string; startTime: string; endTime: string; location: string; notified: number }>(path('/coach/sessions'), input));
  const add = () => {
    const d = drill.trim();
    if (d && !drills.includes(d)) setDrills([...drills, d].slice(0, 12));
    setDrill('');
  };

  if (send.data) {
    const r = send.data;
    return (
      <SuccessScreen
        title={tr('Session added')}
        subtitle={r.notified ? tr('{n} players were notified. It now shows in their schedule.', { n: r.notified }) : tr('It now shows in the players’ schedule.')}
        cardTitle={r.title}
        cardLines={[rest ? fmtDay(r.day) : dots(fmtDay(r.day), match ? clock(start) : fmtRange(r.startTime, r.endTime), r.location)]}
        primary={tr('Back to training plan')}
        onPrimary={() => finish('/coach/plan')}
      />
    );
  }
  const count = team.data?.items.length;
  return (
    <Screen
      title={tr('Add session')}
      subtitle={team.data ? dots(team.data.team.name, tr('{n} players', { n: count! })) : undefined}
      onBack={back}
      gap={20}
      footer={
        <>
          <ErrorLine error={send.error} />
          <Button label={notify ? tr('Save and notify players') : tr('Save session')} loading={send.isPending} onPress={() => { setTried(true); if (check.success) send.mutate(undefined); }} testID="save-session" />
        </>
      }
    >
      <Segmented label={tr('Session type')} value={type} onChange={setType} options={[['COURT', tr('Court')], ['GYM', tr('Gym')], ['MATCH', tr('Match')], ['REST', tr('Rest')]]} />
      <Input label={match ? tr('Opponent') : tr('Title')} placeholder={match ? tr('e.g. Zamalek U16') : rest ? tr('Rest day') : tr('e.g. Court: Free throws')} value={title} onChangeText={setTitle} error={problem('title')} testID="title" maxLength={160} />
      <DateField label={tr('Date')} value={date} min={today} onChange={setDate} />
      {rest ? null : (
        <>
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}><PickField label={tr('Starts')} icon="clock" value={clock(start)} placeholder="" onPress={() => setPicking('start')} /></View>
            {match ? null : <View style={{ flex: 1 }}><PickField label={tr('Ends')} icon="clock" value={clock(end)} placeholder="" error={problem('endTime')} onPress={() => setPicking('end')} /></View>}
          </Row>
          <Input label={tr('Place')} placeholder={tr('e.g. Indoor Hall 2')} value={place} onChangeText={setPlace} error={problem('location')} testID="place" maxLength={160} />
        </>
      )}
      {match ? <Segmented label={tr('Where do we play?')} value={side} onChange={setSide} options={[['HOME', tr('Home')], ['AWAY', tr('Away')]]} /> : null}
      {match || rest ? null : (
        <View style={{ gap: 8 }}>
          <Input label={tr('Drills')} placeholder={tr('e.g. Shooting form')} value={drill} onChangeText={setDrill} onSubmitEditing={add} maxLength={80} testID="drill"
            right={<Tap onPress={add} disabled={!drill.trim()} label={tr('Add drill')} testID="add-drill" style={{ height: 48, paddingHorizontal: 14, justifyContent: 'center' }}><T v="13S" c="ink">{tr('+ Add drill')}</T></Tap>} />
          {drills.length ? (
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {drills.map((d) => <Tap key={d} onPress={() => setDrills(drills.filter((x) => x !== d))} label={tr('Remove {name}', { name: d })} style={{ minHeight: 44, justifyContent: 'center' }}><Badge label={`${d}  ✕`} bg="tint" c="ink" /></Tap>)}
            </Row>
          ) : null}
        </View>
      )}
      <Card pad={16}>
        <Row gap={12}>
          <Icon name="bell" size={20} c="ink" />
          <View style={{ flex: 1 }}><T v="14S">{tr('Notify players')}</T><T v="12M" c="steel">{tr('They get a notification and see it in My schedule')}</T></View>
          <Toggle value={notify} onChange={setNotify} label={tr('Notify players')} />
        </Row>
      </Card>
      <Sheet visible={!!picking} onClose={() => setPicking(null)} title={picking === 'end' ? tr('Ends') : tr('Starts')}>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {TIMES.filter((t) => picking !== 'end' || t > start).map((t) => (
            <Pill key={t} label={clock(t)} selected={t === (picking === 'end' ? end : start)} onPress={() => {
              if (picking === 'end') setEnd(t);
              else { setStart(t); if (end <= t) setEnd(plus(t, 90)); }
              setPicking(null);
            }} />
          ))}
        </Row>
      </Sheet>
    </Screen>
  );
}
