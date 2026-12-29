import { BODY_AREAS, ReportInjurySchema } from '@sportex/shared';
import { Avatar, Button, Card, colors, Icon, Input, Row, StateView, SuccessScreen, T, Tap, Toggle, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { Segmented } from '@/components/segmented';
import { api, useApi, useSend } from '@/lib/api';
import { dots, firstName, fmtTime } from '@/lib/format';
import { back, finish } from '@/lib/nav';
import type { CoachPlayer } from '@/types';

type Side = 'Left' | 'Right' | 'Both';
type Area = (typeof BODY_AREAS)[number];
const AREAS: Record<Area, string> = { Ankle: 'Ankle', Knee: 'Knee', Thigh: 'Thigh', Shoulder: 'Shoulder', 'Wrist / hand': 'Wrist / hand', Back: 'Back', Head: 'Head', Other: 'Other' };
/** The back and the head have no left or right in the summary. */
const place = (area: Area, side: Side) => (side === 'Both' ? tr(AREAS[area]) : `${side === 'Left' ? tr('Left') : tr('Right')} ${tr(AREAS[area]).toLowerCase()}`);

export default function ReportInjury() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  const q = useApi<CoachPlayer>(`/coach/players/${playerId}`);
  const [now] = useState(() => new Date());
  const [area, setArea] = useState<Area | null>(null);
  const [side, setSide] = useState<Side>('Right');
  const [pain, setPain] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [stop, setStop] = useState(true);
  const [tried, setTried] = useState(false);
  const d = q.data;
  const during = d?.todaySessions.filter((s) => { const age = now.getTime() - new Date(s.startTime).getTime(); return age >= 0 && age < 3 * 3_600_000; }).pop();
  const input = { bodyArea: area, side, painLevel: pain, description: text, stopTraining: stop, sessionId: during?.id };
  const ok = ReportInjurySchema.safeParse(input).success;
  const send = useSend(() => api.post<{ fullName: string; bodyArea: Area; side: Side; painLevel: number; onHold: boolean; doctorName: string | null; sentAt: string }>(`/coach/players/${playerId}/injuries`, input));

  if (send.data) {
    const r = send.data;
    const doctor = r.doctorName ?? tr('The club doctor');
    const name = firstName(r.fullName);
    return (
      <SuccessScreen
        title={tr('Sent to the doctor')}
        subtitle={r.onHold ? tr('{doctor} was notified. {name} is on medical hold until the doctor clears them.', { doctor, name }) : tr('{doctor} was notified and will check {name}.', { doctor, name })}
        cardTitle={dots(r.fullName, place(r.bodyArea, r.side))}
        cardLines={[dots(tr('Pain {n}/10', { n: r.painLevel }), tr('Sent today, {time}', { time: fmtTime(r.sentAt) }))]}
        primary={tr('Back to my players')}
        onPrimary={() => finish('/coach/players')}
      />
    );
  }
  const held = d?.health.onHold;
  return (
    <Page
      q={q}
      title={tr('Report an injury')}
      subtitle={d ? dots(d.fullName, d.jerseyNumber != null && `#${d.jerseyNumber}`) : undefined}
      gap={20}
      footer={!d || held ? null : (
        <>
          <ErrorLine error={send.error} />
          {tried && !ok ? <T v="12M" c="red" center>{!area ? tr('Choose where it is') : pain === null ? tr('Choose the pain level') : tr('Describe what happened')}</T> : null}
          <Button kind="danger" label={tr('Send to doctor')} loading={send.isPending} onPress={() => { setTried(true); if (ok) send.mutate(undefined); }} testID="send-injury" />
        </>
      )}
    >
      {(p) => held ? (
        <StateView mode="empty" icon="recovery" title={tr('Already on medical hold')} message={tr('The club doctor is looking after {name}.', { name: firstName(p.fullName) })} action={tr('Go back')} onAction={back} />
      ) : (
        <>
          <Card pad={18}><Row gap={10}><Icon name="clock" size={18} c="steel" /><T v="14S" flex>{dots(tr('Today, {time}', { time: fmtTime(now) }), during && tr('during {title}', { title: during.title }))}</T></Row></Card>
          <View style={{ gap: 8 }}>
            <T v="13S">{tr('Where is it?')}</T>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {BODY_AREAS.map((a) => {
                const on = a === area;
                return <Tap key={a} onPress={() => setArea(a)} label={tr(AREAS[a])} accessibilityState={{ selected: on }} testID={`area-${a}`} style={{ height: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: on ? colors.navy : colors.border, backgroundColor: on ? colors.navy : colors.white, justifyContent: 'center' }}><T v="14S" c={on ? 'white' : 'navy'}>{tr(AREAS[a])}</T></Tap>;
              })}
            </Row>
          </View>
          <Segmented label={tr('Side')} value={side} onChange={setSide} options={[['Left', tr('Left')], ['Right', tr('Right')], ['Both', tr('Both')]]} />
          <View style={{ gap: 8 }}>
            <T v="13S">{tr('Pain level (0 – 10)')}</T>
            <Row gap={4}>
              {Array.from({ length: 11 }, (_, n) => {
                const on = n === pain;
                return <Tap key={n} onPress={() => setPain(n)} label={tr('Pain {n} out of 10', { n })} accessibilityState={{ selected: on }} testID={`pain-${n}`} style={{ flex: 1, height: 44, borderRadius: 8, borderWidth: 1, borderColor: on ? colors.red : colors.border, backgroundColor: on ? colors.red : colors.white, alignItems: 'center', justifyContent: 'center' }}><T v="13B" c={on ? 'white' : 'steel'}>{n}</T></Tap>;
              })}
            </Row>
          </View>
          <Input multiline label={tr('What happened?')} placeholder={tr('How it happened, and what you saw')} value={text} onChangeText={setText} maxLength={2000} testID="what" />
          <Card pad={16}>
            <Row gap={12}>
              <View style={{ flex: 1 }}><T v="14S">{tr('Stop training until cleared')}</T><T v="12M" c="steel">{stop ? tr('{name} moves to Medical hold now', { name: firstName(p.fullName) }) : tr('{name} can keep training', { name: firstName(p.fullName) })}</T></View>
              <Toggle value={stop} onChange={setStop} label={tr('Stop training until cleared')} />
            </Row>
          </Card>
          <Card pad={16} gap={10}>
            <Row gap={12}>
              <Avatar name={p.health.doctorName ?? tr('Club doctor')} bg="limeTint" c="limeDark" />
              <View style={{ flex: 1 }}><T v="14S">{tr('Sends to {doctor}', { doctor: p.health.doctorName ?? tr('the club doctor') })}</T><T v="12M" c="steel">{tr('Club doctor')}</T></View>
            </Row>
            <Row gap={8} align="flex-start"><Icon name="lock" size={16} c="steel" /><T v="12M" c="steel" flex>{tr('Only the doctor sees the details. You will see Cleared or Medical hold.')}</T></Row>
          </Card>
        </>
      )}
    </Page>
  );
}
