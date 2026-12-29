import { Button, Card, Color, colors, ConfirmDialog, Row, SportexLogo, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Share, useWindowDimensions, View } from 'react-native';
import { Done } from '@/components/done';
import { Page } from '@/components/page';
import { Qr, qrSvg } from '@/components/qr';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { sharePdf } from '@/lib/files';
import { dayParts, fmtDate, fmtDay, ymdOf } from '@/lib/format';
import { back, finish, go } from '@/lib/nav';
import type { Invite } from '@/types';
import { inviteLabel } from './index';

type State = 'done' | 'now' | 'next' | 'bad';
const half = { flex: 1, paddingHorizontal: 4 };
const fullDay = (d: string) => `${dayParts(d).weekday}, ${fmtDate(d)}`;

function Step({ n, state, title, text }: { n: number; state: State; title: string; text: string }) {
  const [label, c]: [string, Color] = { done: [tr('Completed'), 'ink'], now: [tr('In progress'), 'limeDark'], next: [tr('Pending'), 'steel'], bad: [tr('Rejected'), 'red'] }[state] as [string, Color];
  const bg = { done: colors.blue, now: colors.lime, next: colors.border, bad: colors.red }[state];
  return (
    <Row align="flex-start" gap={10} style={{ paddingVertical: 8 }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <T v="14S" c={state === 'done' || state === 'bad' ? 'white' : 'navy'}>{state === 'done' ? '✓' : state === 'bad' ? '✕' : String(n)}</T>
      </View>
      <View style={{ flex: 1, gap: 2 }}><T v="16S">{title}</T><T v="12M" c="steel">{text}</T></View>
      <T v="12S" c={c}>{label}</T>
    </Row>
  );
}

function Pass({ v, askCancel }: { v: Invite; askCancel: () => void }) {
  const [gate, setGate] = useState(false);
  const { width } = useWindowDimensions();
  const token = v.qrToken!;
  const pair = (label: string, value: string) => <View style={{ alignItems: 'center' }}><T v="12R" c="steel">{label}</T><T v="12B">{value}</T></View>;
  const pdf = () => sharePdf(tr('Visitor QR invitation'), `${v.visitorName}  •  ${v.refCode}`, [
    { svg: qrSvg(token), facts: [[tr('Valid only on'), fullDay(v.visitDate)], ...(v.visitorBirthDate ? [[tr('Date of birth'), fmtDate(v.visitorBirthDate)] as [string, string]] : []), [tr('Invited by'), `${v.memberName} • ${v.membershipNo}`]] },
  ]);
  return (
    <>
      <Card pad={0} r={12} gap={12} style={{ alignItems: 'center', overflow: 'hidden', paddingBottom: 20 }}>
        <View style={{ height: 7, alignSelf: 'stretch', backgroundColor: colors.lime }} />
        <SportexLogo width={120} />
        <T v="12S" c="steel">{tr('Valid on {day} only', { day: fmtDay(v.visitDate) })}</T>
        <Qr value={token} size={190} label={tr('QR pass for {name}', { name: v.visitorName })} />
        <View style={{ alignItems: 'center' }}>
          <T v="16B">{v.visitorName}</T>
          {v.visitorNameAr ? <T v="13S">{v.visitorNameAr}</T> : null}
        </View>
        {pair(tr('Valid only on'), fullDay(v.visitDate))}
        {v.visitorBirthDate ? pair(tr('Date of birth'), fmtDate(v.visitorBirthDate)) : null}
        {pair(tr('Invited by'), `${v.memberName} • ${v.membershipNo}`)}
      </Card>
      <Row gap={10}>
        <Button small kind="dangerLink" label={tr('Cancel invitation')} style={{ ...half, height: 48, backgroundColor: '#FEF0EF' }} onPress={askCancel} testID="cancel-invite" />
        <Button small label={tr('Show at the gate')} style={half} onPress={() => setGate(true)} testID="show-gate" />
      </Row>
      <Row gap={10}>
        <Button small kind="secondary" label={tr('Share link')} style={half} onPress={() => void Share.share({ message: v.shareUrl! }).catch(() => {})} />
        <Button small kind="secondary" label={tr('Download PDF')} style={half} onPress={() => void pdf()} />
      </Row>
      <Modal visible={gate} animationType="fade" onRequestClose={() => setGate(false)}>
        <View style={{ flex: 1, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 }}>
          <Qr value={token} size={Math.min(width - 48, 420)} label={tr('QR pass for {name}', { name: v.visitorName })} />
          <T v="24B" center>{v.visitorName}</T>
          <T v="16M" c="steel" center>{tr('Valid on {day} only', { day: fmtDay(v.visitDate) })}</T>
          <Button label={tr('Close')} kind="secondary" style={{ alignSelf: 'stretch' }} onPress={() => setGate(false)} testID="close-gate" />
        </View>
      </Modal>
    </>
  );
}

export default function InviteScreen() {
  const { id, pass } = useLocalSearchParams<{ id: string; pass?: string }>();
  const q = useApi<Invite>(`/visitors/${id}`);
  const [asking, setAsking] = useState(false);
  const cancel = useSend(() => api.post(`/visitors/${id}/cancel`), () => setAsking(false));
  const v = q.data;
  const showPass = !!pass && !!v?.qrToken;
  const off = v?.status === 'CANCELLED';
  const again = v ? `/visitors/new?name=${encodeURIComponent(v.visitorName)}&nameAr=${encodeURIComponent(v.visitorNameAr ?? '')}&born=${v.visitorBirthDate ?? ''}` : '/visitors/new';

  return (
    <Page
      q={q}
      title={off ? tr('Invitation cancelled') : showPass ? tr('Visitor QR invitation') : tr('Invitation request')}
      gap={12}
      onBack={back}
      right={off ? <Done onPress={() => finish('/services')} /> : undefined}
      footer={off ? <Button label={tr('New invitation')} onPress={() => finish('/visitors/new')} testID="new-invite" />
        : v?.status === 'COMPLETED' || v?.status === 'EXPIRED' ? <Button label={tr('Back to services')} onPress={() => finish('/services')} />
        : v?.status === 'REJECTED' ? <Button label={tr('Choose another date')} onPress={() => go(again)} testID="other-date" /> : null}
    >
      {(x) => {
        const dialog = (
          <ConfirmDialog
            visible={asking}
            title={tr('Cancel this invitation?')}
            message={tr('{name}, {day}. The QR pass stops working at once.', { name: x.visitorName, day: fmtDay(x.visitDate) })}
            safe={tr('Keep invitation')}
            action={tr('Cancel invitation')}
            loading={cancel.isPending}
            error={cancel.error ? errorText(cancel.error) : null}
            onClose={() => setAsking(false)}
            onConfirm={() => cancel.mutate(undefined)}
          />
        );
        if (off) {
          return (
            <View style={{ gap: 10, paddingTop: 20 }}>
              <T v="24B" style={{ lineHeight: 36 }}>{tr('Your invitation request was cancelled')}</T>
              <T v="14M" c="steel">{tr('The record is updated and the Club Admin will not process it')}</T>
            </View>
          );
        }
        if (showPass) return <><Pass v={x} askCancel={() => setAsking(true)} />{dialog}</>;
        const s = x.status;
        const approved = s === 'APPROVED' || s === 'COMPLETED' || (s === 'EXPIRED' && !!x.qrToken);
        const chip = inviteLabel(s);
        const active = !!x.membershipValidUntil && x.membershipValidUntil >= ymdOf(new Date());
        return (
          <>
            <Card pad={16} r={16} gap={10}>
              <T v="12S" c="steel">{tr('Request {code}', { code: x.refCode })}</T>
              <T v="20B" accessibilityRole="header">{x.visitorName}</T>
              <View style={{ alignSelf: 'flex-start', backgroundColor: colors[chip.bg], borderRadius: 21, paddingHorizontal: 12, paddingVertical: 8 }}><T v="12S" c={chip.c} testID="invite-status">{chip.label}</T></View>
              <T v="12S" c="ink">{tr('Visit date: {day}', { day: fullDay(x.visitDate) })}</T>
            </Card>
            <Card pad={16} r={16} gap={2}>
              <T v="17S" accessibilityRole="header">{tr('Request journey')}</T>
              <Step n={1} state="done" title={tr('Request submitted')} text={tr('Member sends the visitor invitation request')} />
              <Step n={2} state={active ? 'done' : 'bad'} title={tr('Membership status check')} text={x.membershipValidUntil ? tr('{state}  •  Valid until {day}', { state: active ? tr('Your membership is active') : tr('Your membership has ended'), day: fmtDate(x.membershipValidUntil) }) : tr('No active membership')} />
              <Step n={3} state={s === 'REJECTED' ? 'bad' : approved ? 'done' : s === 'PENDING' ? 'now' : 'next'} title={tr('Club Admin date review')} text={s === 'REJECTED' ? x.reviewNote ?? tr('The requested date was not approved. Please choose another date.') : approved ? tr('Visit date approved') : tr('The Club Admin is checking the visit date')} />
              <Step n={4} state={approved ? 'done' : 'next'} title={tr('Confirmation and QR invitation')} text={approved ? tr('QR invitation sent to your notifications') : tr('Sent automatically after approval')} />
              <Step n={5} state={s === 'COMPLETED' ? 'done' : s === 'APPROVED' ? 'now' : 'next'} title={tr('Gate QR scan and entry decision')} text={s === 'COMPLETED' ? tr('QR scanned  •  Entry allowed') : tr('The Club Admin scans the QR on the visit day')} />
            </Card>
            {s === 'PENDING' || s === 'APPROVED' ? (
              <Row gap={10}>
                <Button small kind="dangerLink" label={tr('Cancel invitation')} style={{ ...half, height: 48, backgroundColor: '#FEF0EF' }} onPress={() => setAsking(true)} testID="cancel-invite" />
                {x.qrToken ? <Button small label={tr('View QR invitation')} style={half} onPress={() => go(`/visitors/${id}?pass=1`)} testID="view-qr" />
                  : <Button small label={tr('Check status')} loading={q.isFetching} style={half} onPress={() => void q.refetch()} testID="check-status" />}
              </Row>
            ) : null}
            {dialog}
          </>
        );
      }}
    </Page>
  );
}
