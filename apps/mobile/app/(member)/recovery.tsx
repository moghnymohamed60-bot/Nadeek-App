import { daysBetween } from '@sportex/shared';
import { Avatar, Badge, Bar, Button, Card, colors, Fact, Icon, Input, Pill, Ring, Row, Sheet, StateView, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { CheckBox } from '@/components/check';
import { ErrorLine, Page } from '@/components/page';
import { api, useApi, useSend } from '@/lib/api';
import { shareEvent, sharePdf } from '@/lib/files';
import { dayParts, dots, firstName, fmtDate, fmtDay, fmtShort, fmtSpan, fmtTime, ymdOf } from '@/lib/format';

import type { ClubView, RecoveryPlan, RecoveryView } from '@/types';

const doctorShort = (name: string) => `Dr. ${firstName(name.replace(/^Dr\.?\s+/i, ''))}`;

function Plan({ d, p }: { d: RecoveryView; p: RecoveryPlan }) {
  const s = p.sections;
  const club = useApi<ClubView>('/account/club');
  const [question, setQuestion] = useState('');
  const [ask, setAsk] = useState<string | null>(null);
  const tick = useSend((v: { key: string; count: number }) => api.post(`/medical/recovery/${p.id}/ticks`, v));
  const send = useSend((text: string) => api.post(`/medical/recovery/${p.id}/questions`, { question: text }), () => { setQuestion(''); setAsk(null); });
  const confirm = useSend(() => api.post(`/medical/recovery/${p.id}/confirm`));
  const doctor = doctorShort(p.doctorName);
  const total = Math.max(1, daysBetween(s.startDate, s.returnDate));
  const day = Math.min(total, Math.max(1, daysBetween(s.startDate, d.today) + 1));
  const done = s.checklist.filter((c) => c.count >= c.times).length;
  const check = p.nextCheckupAt ? dayParts(ymdOf(p.nextCheckupAt)) : null;
  const phone = club.data?.contacts.medicalPhone ?? club.data?.contacts.phone;
  const dot = (c: string) => <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c, marginTop: 9 }} />;
  const pdf = () =>
    sharePdf(p.title, `${d.fullName}  •  ${p.doctorName}  •  ${fmtDate(ymdOf(p.sentAt))}`, [
      { title: tr('In simple words'), lines: [s.simple] },
      { title: tr('What the doctor found'), facts: [[tr('Diagnosis'), p.diagnosis ?? p.title], [tr('Severity'), s.severity]] },
      { title: tr('Every day'), lines: s.checklist.map((c) => `${c.title}. ${c.detail}`) },
      { title: tr('Your roadmap'), facts: s.roadmap.map((r) => [r.title, r.to ? fmtSpan(r.from, r.to) : tr('From {day}', { day: fmtShort(r.from) })]) },
      { title: tr('You can'), lines: s.youCan },
      { title: tr('Please avoid'), lines: s.avoid },
      { title: tr('Contact the medical desk if…'), lines: s.warnings },
      ...(p.nextCheckupAt ? [{ title: tr('Next check-up'), lines: [`${fmtDate(ymdOf(p.nextCheckupAt))}, ${fmtTime(p.nextCheckupAt)}, ${s.checkupPlace}`] }] : []),
    ]);

  return (
    <>
      <Card bg="navy" r={24} gap={18}>
        <Row gap={6} style={{ alignSelf: 'flex-start', backgroundColor: d.onHold ? colors.amberTint : colors.limeTint, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: d.onHold ? colors.amber : colors.limeDark }} />
          <T v="12B" c={d.onHold ? 'amber' : 'limeDark'}>{d.onHold ? tr('Resting  •  not cleared to train') : tr('Cleared to train')}</T>
        </Row>
        <Row gap={18}>
          <Ring value={(100 * day) / total} size={104}>
            <T v="22B" c="onDark" style={{ lineHeight: 30 }}>{tr('Day {n}', { n: day })}</T>
            <T v="11S" c="onDarkMuted">{tr('of about {n}', { n: total })}</T>
          </Ring>
          <View style={{ flex: 1, gap: 6 }}>
            <T v="19B" c="onDark" style={{ lineHeight: 26 }}>{s.headline}</T>
            <T v="13M" c="onDarkMuted">{p.nextCheckupAt ? tr('Return around {day}, after your check-up on {check}', { day: fmtShort(s.returnDate), check: fmtShort(ymdOf(p.nextCheckupAt)) }) : tr('Return around {day}', { day: fmtShort(s.returnDate) })}</T>
          </View>
        </Row>
        <Row gap={10} style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 10 }}>
          <Avatar name={p.doctorName} size={32} bg="blue" c="white" />
          <View style={{ flex: 1 }}>
            <T v="13S" c="onDark">{dots(p.doctorName, tr('Club Medical Team'))}</T>
            <T v="12M" c="onDarkMuted">{dots(tr('Sent {day}, {time}', { day: fmtShort(ymdOf(p.sentAt)), time: fmtTime(p.sentAt) }), p.confirmedAt ? tr('Confirmed') : tr('New'))}</T>
          </View>
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="18B" accessibilityRole="header">{tr('Today, {day}', { day: fmtDay(d.today) })}</T>
          <T v="13S" c="ink">{tr('{a} of {b} done', { a: done, b: s.checklist.length })}</T>
        </Row>
        <Bar value={(100 * done) / Math.max(1, s.checklist.length)} />
        <ErrorLine error={tick.error} />
        <View>
          {s.checklist.map((c, i) => {
            const on = c.count >= c.times;
            return (
              <Tap key={c.key} disabled={c.locked || tick.isPending} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: c.locked }} label={`${c.title}. ${c.detail}`} testID={`tick-${c.key}`}
                onPress={() => tick.mutate({ key: c.key, count: on ? 0 : c.count + 1 })}>
                <Row align="flex-start" style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: colors.line }}>
                  <CheckBox on={on} muted={c.locked} />
                  <View style={{ flex: 1 }}>
                    <T v="15S">{c.title}</T>
                    <T v="12M" c="steel">{c.locked && c.from ? tr('Unlocks on Day {n} ({day})', { n: daysBetween(s.startDate, c.from) + 1, day: fmtShort(c.from) }) : c.times > 1 ? dots(c.detail, tr('{a} of {b} done', { a: c.count, b: c.times })) : c.detail}</T>
                  </View>
                </Row>
              </Tap>
            );
          })}
        </View>
      </Card>

      <View style={{ gap: 12 }}>
        <T v="18B" accessibilityRole="header">{tr('Your roadmap')}</T>
        <Row gap={8} align="stretch" style={{ flexWrap: 'wrap' }}>
          {s.roadmap.map((r, i) => {
            const now = r.from <= d.today && (!r.to || r.to >= d.today);
            return (
              <View key={r.title} style={{ flex: 1, minWidth: 100, borderRadius: 16, padding: 12, gap: 8, backgroundColor: now ? colors.blue : colors.white, borderWidth: 1, borderColor: now ? colors.blue : colors.line }}>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: now ? colors.white : colors.tint }}><T v="12B" c="ink">{i + 1}</T></View>
                <T v="14B" c={now ? 'white' : 'navy'}>{r.title}</T>
                <T v="12M" c={now ? 'white' : 'steel'}>{r.to ? fmtSpan(r.from, r.to) : tr('From {day}', { day: fmtShort(r.from) })}</T>
              </View>
            );
          })}
        </Row>
      </View>

      <Card gap={0}>
        <T v="18B" accessibilityRole="header">{tr('What the doctor found')}</T>
        <View style={{ backgroundColor: colors.tint, borderRadius: 14, padding: 14, gap: 4, marginTop: 12, marginBottom: 6 }}>
          <T v="12B" c="ink">{tr('In simple words')}</T>
          <T v="14M">{s.simple}</T>
        </View>
        <Fact label={tr('Diagnosis')} value={p.diagnosis ?? p.title} />
        <Fact label={tr('Severity')} value={s.severity} />
        <Fact label={tr('Happened')} value={[p.happenedDuring, fmtShort(ymdOf(p.happenedAt))].filter(Boolean).join(', ')} />
        <Fact label={tr('Checked')} value={`${s.checkupPlace}, ${fmtShort(ymdOf(p.sentAt))}`} />
      </Card>

      <View style={{ gap: 12 }}>
        <T v="18B" accessibilityRole="header">{tr('Do and avoid')}</T>
        {([[tr('You can'), 'green', 'check', s.youCan], [tr('Please avoid'), 'red', 'close', s.avoid]] as const).map(([title, c, icon, list]) => (
          <Card key={title} gap={10}>
            <T v="15B" c={c}>{title}</T>
            {list.map((x) => <Row key={x} gap={10} align="flex-start"><View style={{ paddingTop: 3 }}><Icon name={icon} size={18} c={c} /></View><T v="14M" flex>{x}</T></Row>)}
          </Card>
        ))}
      </View>

      {check && p.nextCheckupAt ? (
        <Card>
          <Row gap={14}>
            <View style={{ width: 56, height: 62, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><T v="12S" c="ink">{check.monthShort}</T><T v="22B" c="ink" style={{ lineHeight: 28 }}>{check.date}</T></View>
            <View style={{ flex: 1 }}>
              <T v="16B">{tr('Check-up with {doctor}', { doctor })}</T>
              <T v="13M" c="steel">{dots(check.weekdayShort, fmtTime(p.nextCheckupAt), s.checkupPlace)}</T>
            </View>
          </Row>
          <T v="13M" c="steel">{tr('Bring any questions. The doctor will decide if you can start training again.')}</T>
          <Row gap={10}>
            <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Add to calendar')} onPress={() => void shareEvent({ id: p.id, title: tr('Check-up with {doctor}', { doctor }), start: p.nextCheckupAt!, minutes: 30, place: s.checkupPlace })} /></View>
            <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Change time')} onPress={() => setAsk(tr('Please change my check-up on {day}. A better time for me is: ', { day: fmtShort(ymdOf(p.nextCheckupAt!)) }))} /></View>
          </Row>
        </Card>
      ) : null}

      <Card bg="redTint" gap={10}>
        <T v="16B" c="red">{tr('Contact the medical desk if…')}</T>
        {s.warnings.map((w) => <Row key={w} gap={10} align="flex-start">{dot(colors.red)}<T v="14M" flex>{w}</T></Row>)}
        <Row gap={10} style={{ paddingTop: 6 }}>
          {phone ? <View style={{ flex: 1 }}><Button small kind="danger" label={tr('Call medical desk')} onPress={() => void Linking.openURL(`tel:${phone}`).catch(() => {})} /></View> : null}
          <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Message {doctor}', { doctor })} onPress={() => setAsk('')} /></View>
        </Row>
      </Card>

      <View>
        <Card>
          <View><T v="18B" accessibilityRole="header">{tr('Have a question?')}</T><T v="13M" c="steel">{tr('{doctor} usually replies within a day', { doctor })}</T></View>
          {p.questions.map((x) => (
            <View key={x.id} style={{ gap: 6 }}>
              <View style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: colors.blue, borderRadius: 14, padding: 12 }}><T v="14M" c="white">{x.question}</T></View>
              <View style={{ alignSelf: 'flex-start', maxWidth: '88%', backgroundColor: colors.bg, borderRadius: 14, padding: 12 }}><T v="14M" c={x.answer ? 'navy' : 'steel'}>{x.answer ?? tr('Sent. Waiting for an answer.')}</T></View>
            </View>
          ))}
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {[tr('Can I go to school?'), tr('When can I swim again?'), tr('Can I take the bandage off?'), tr('The pain is getting worse')].map((x) => <Pill key={x} label={x} onPress={() => setQuestion(x)} />)}
          </Row>
          <Input
            placeholder={tr('Write your question…')} value={question} onChangeText={setQuestion} maxLength={1000} testID="question" onSubmitEditing={() => question.trim().length > 2 && send.mutate(question)}
            right={
              <Tap onPress={() => send.mutate(question)} disabled={question.trim().length < 3 || send.isPending} label={tr('Send question')} testID="send-question" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}><Icon name="arrowRight" size={16} c="white" /></View>
              </Tap>
            }
          />
          <ErrorLine error={send.error} />
        </Card>
      </View>

      <Card bg={p.confirmedAt ? 'greenTint' : 'tint'}>
        <View style={{ gap: 2 }}>
          <T v="17B">{p.confirmedAt ? tr('You confirmed this plan') : tr('Finished reading?')}</T>
          <T v="13M" c="steel">{p.confirmedAt ? tr('{doctor} knows you read it on {day}', { doctor, day: fmtShort(ymdOf(p.confirmedAt)) }) : tr('Let {doctor} know you understood your plan', { doctor })}</T>
        </View>
        {p.confirmedAt ? null : <><ErrorLine error={confirm.error} /><Button small label={tr('I’ve read and understood')} loading={confirm.isPending} onPress={() => confirm.mutate(undefined)} testID="confirm-plan" /></>}
      </Card>

      <Row gap={10}>
        <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Ask my doctor')} onPress={() => setAsk('')} /></View>
        <View style={{ flex: 1 }}><Button small kind="secondary" label={tr('Download PDF')} onPress={() => void pdf()} /></View>
      </Row>

      <Sheet visible={ask !== null} onClose={() => setAsk(null)} title={tr('Message {doctor}', { doctor })}>
        <Input label={tr('Your message')} multiline value={ask ?? ''} onChangeText={setAsk} maxLength={1000} placeholder={tr('Write your question…')} />
        <ErrorLine error={send.error} />
        <Button label={tr('Send')} loading={send.isPending} disabled={(ask ?? '').trim().length < 3} onPress={() => send.mutate(ask!)} />
      </Sheet>
    </>
  );
}

export default function Recovery() {
  const params = useLocalSearchParams<{ memberId?: string }>();
  const [memberId, setMemberId] = useState(params.memberId ?? '');
  const q = useApi<RecoveryView>(`/medical/recovery${memberId ? `?memberId=${memberId}` : ''}`);
  const d = q.data;
  return (
    <Page q={q} title={memberId && d ? tr('Recovery of {name}', { name: firstName(d.fullName) }) : tr('My recovery')} subtitle={d?.plan?.title.replace(', ', '  •  ')}>
      {(d) => (
        <>
          {d.children.length ? (
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Pill label={tr('Me')} selected={!memberId} onPress={() => setMemberId('')} />
              {d.children.map((c) => <Pill key={c.memberId} label={firstName(c.fullName)} selected={memberId === c.memberId} onPress={() => setMemberId(c.memberId)} />)}
            </Row>
          ) : null}
          {d.plan ? <Plan key={d.plan.id} d={d} p={d.plan} /> : (
            <StateView mode="empty" icon={d.onHold ? 'clock' : 'recovery'} title={d.onHold ? tr('Medical hold') : tr('No recovery plan')} message={d.onHold ? tr('The club doctor has your case. Your plan appears here as soon as it is sent.') : tr('You are cleared to train. If the doctor sends you a plan, it appears here.')} />
          )}
          {d.past.length ? (
            <View style={{ gap: 10 }}>
              <T v="18B" accessibilityRole="header">{tr('Past recovery plans')}</T>
              {d.past.map((x) => {
                const m = dayParts(x.day);
                return (
                  <Card key={x.id} pad={16} r={18}>
                    <Row><View style={{ flex: 1 }}><T v="15S">{x.title}</T><T v="12M" c="steel">{dots(x.doctorName, `${m.monthShort} ${m.year}`)}</T></View>{x.clearedOn ? <Badge label={tr('Cleared {day}', { day: fmtShort(x.clearedOn) })} bg="greenTint" c="green" /> : null}</Row>
                  </Card>
                );
              })}
            </View>
          ) : null}
          <Row gap={8} align="flex-start"><View style={{ paddingTop: 2 }}><Icon name="lock" size={16} c="steel" /></View><T v="12M" c="steel" flex>{tr('Private to you and your doctor, and a parent if you are under 18. Your coach only sees “Cleared” or “Not cleared”')}</T></Row>
        </>
      )}
    </Page>
  );
}
