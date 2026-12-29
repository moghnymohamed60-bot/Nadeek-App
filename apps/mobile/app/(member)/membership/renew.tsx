import { Button, Card, colors, Divider, Row, StateView, SuccessScreen, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { CheckBox } from '@/components/check';
import { ErrorLine, Page } from '@/components/page';
import { Method, PayMethod } from '@/components/pay-method';
import { PaySheet } from '@/components/pay-sheet';
import { api, newKey, queryClient, useApi, useSend } from '@/lib/api';
import { dots, fmtDate, fmtEgp, fmtShort, memberType, relationLabel } from '@/lib/format';
import { back, finish } from '@/lib/nav';
import { useAuth } from '@/store/auth';
import type { List, Payment, RenewalItem } from '@/types';

const span = (p: { start: string; end: string }) => `${fmtShort(p.start)} ${p.start.slice(0, 4)} – ${fmtShort(p.end)} ${p.end.slice(0, 4)}`;

export default function Renew() {
  const q = useApi<List<RenewalItem>>('/memberships/renewal');
  // "?memberId=" opens the page with one person already chosen.
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const me = useAuth((s) => s.user?.fullName);
  const [picked, setPicked] = useState<string[]>(memberId ? [memberId] : []);
  const [step, setStep] = useState<'choose' | 'pay'>('choose');
  const [method, setMethod] = useState<Method>('CARD');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [done, setDone] = useState<'paid' | 'club' | null>(null);
  // The list refreshes after paying, so the receipt keeps what was bought.
  const [bought, setBought] = useState<RenewalItem[]>([]);
  const key = useRef(newKey());

  const chosen = (q.data?.items ?? []).filter((i) => picked.includes(i.memberId));
  const total = chosen.reduce((n, i) => n + i.priceEgp, 0);
  const send = useSend(
    () => api.post<{ payment: Payment; items: RenewalItem[] }>('/memberships/renewal', { memberIds: picked, method }, { idempotencyKey: key.current }),
    (out) => {
      setBought(out.items);
      if (method === 'CLUB') setDone('club');
      else setPayment(out.payment);
    },
  );
  const toggle = (id: string) => setPicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  if (done) {
    const paid = done === 'paid';
    const ends = [...new Set(bought.map((i) => i.newPeriod.end))];
    return (
      <SuccessScreen
        icon={paid ? 'check' : 'clock'}
        title={!paid ? tr('Pay at the club desk') : bought.length === 1 ? tr('1 membership renewed') : tr('{n} memberships renewed', { n: bought.length })}
        subtitle={!paid ? tr('The renewal starts as soon as the club has your payment') : ends.length === 1 ? tr('Valid until {day}', { day: fmtDate(ends[0]!) }) : undefined}
        cardTitle={paid ? tr('{amount} paid', { amount: fmtEgp(bought.reduce((n, i) => n + i.priceEgp, 0)) }) : tr('{amount} to pay', { amount: fmtEgp(bought.reduce((n, i) => n + i.priceEgp, 0)) })}
        cardLines={bought.map((i) => `${paid ? '✓' : '•'}  ${i.fullName}${ends.length > 1 ? `  •  ${tr('until {day}', { day: fmtDate(i.newPeriod.end) })}` : ''}`)}
        primary={tr('View my membership')}
        onPrimary={() => finish('/membership')}
        onDone={() => finish('/services')}
      />
    );
  }
  const spans = [...new Set(chosen.map((i) => span(i.newPeriod)))];
  return (
    <>
      <Page
        q={q}
        title={step === 'choose' ? tr('Renew membership') : tr('Confirm renewal')}
        onBack={step === 'choose' ? back : () => setStep('choose')}
        gap={12}
        footer={!q.data?.items.length ? null : step === 'choose' ? (
          <Row>
            <View style={{ flex: 1 }}>
              <T v="17S">{!chosen.length ? tr('No members selected') : chosen.length === 1 ? tr('1 member') : tr('{n} members', { n: chosen.length })}</T>
              <T v="12M" c="steel">{chosen.length ? tr('Total {amount}', { amount: fmtEgp(total) }) : tr('Tap a member to select')}</T>
            </View>
            <Button small label={tr('Continue')} disabled={!chosen.length} onPress={() => setStep('pay')} testID="continue" style={{ minWidth: 128 }} />
          </Row>
        ) : (
          <>
            <ErrorLine error={send.error} />
            <Button label={method === 'CLUB' ? tr('Confirm and pay at the club') : tr('Pay {amount} & Renew', { amount: fmtEgp(total) })} loading={send.isPending} onPress={() => send.mutate(undefined)} testID="pay-confirm" />
          </>
        )}
      >
        {({ items }) => {
          if (!items.length) return <StateView mode="empty" icon="membership" title={tr('No plan to renew')} message={tr('Please contact the club administration.')} />;
          const prices = [...new Set(items.map((i) => i.priceEgp))];
          if (step === 'pay') {
            return (
              <>
                <Card pad={16} r={16} gap={10}>
                  <T v="20B" accessibilityRole="header">{tr('Renewal summary')}</T>
                  {chosen.map((i) => (
                    <Row key={i.memberId} style={{ justifyContent: 'space-between' }}><T v="14S" flex>{i.fullName}</T><T v="14S">{fmtEgp(i.priceEgp)}</T></Row>
                  ))}
                  <Divider />
                  <Row style={{ justifyContent: 'space-between' }}><T v="17S">{tr('Total')}</T><T v="20B" c="ink">{fmtEgp(total)}</T></Row>
                  <T v="12M" c="steel">{dots(tr('Paid by {name}', { name: me ?? '' }), spans.length === 1 && spans[0])}</T>
                  {spans.length > 1 ? chosen.map((i) => <T key={i.memberId} v="12M" c="steel">{dots(i.fullName, span(i.newPeriod))}</T>) : null}
                </Card>
                <Card pad={16} r={16} gap={12}>
                  <T v="20B" accessibilityRole="header">{tr('Payment method')}</T>
                  <PayMethod value={method} onChange={(m) => { setMethod(m); key.current = newKey(); }} options={['CARD', 'WALLET', 'CLUB'] as const} />
                </Card>
              </>
            );
          }
          return (
            <>
              <T v="17S">{prices.length === 1 ? tr('Choose who to renew · {price} each', { price: fmtEgp(prices[0]!) }) : tr('Choose who to renew')}</T>
              <Row gap={8}>
                <Button small kind="secondary" label={tr('Select whole family')} onPress={() => setPicked(items.map((i) => i.memberId))} style={{ flex: 1, height: 44, paddingHorizontal: 6 }} />
                <Button small kind="secondary" label={tr('Clear selection')} disabled={!picked.length} onPress={() => setPicked([])} style={{ flex: 1, height: 44, paddingHorizontal: 6 }} />
              </Row>
              {items.map((i) => {
                const on = picked.includes(i.memberId);
                return (
                  <Tap key={i.memberId} onPress={() => { toggle(i.memberId); key.current = newKey(); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} label={`${i.fullName}, ${fmtEgp(i.priceEgp)}`} testID={`renew-${i.membershipNo}`}>
                    <Card pad={14} r={16} style={on ? { borderColor: colors.blue, backgroundColor: '#F4F9FF' } : undefined}>
                      <Row align="flex-start">
                        <CheckBox on={on} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <T v="17S">{i.fullName}</T>
                          <T v="12M" c="steel">{dots(relationLabel(i.relation, i.gender), tr('ID {id}', { id: i.membershipNo }), memberType(i.type))}</T>
                          <T v="12M" c="steel">{i.validUntil ? tr('Valid until {day}', { day: fmtDate(i.validUntil) }) : tr('No membership yet')}</T>
                        </View>
                        <T v="16S" c={on ? 'navy' : 'steel'}>{fmtEgp(i.priceEgp)}</T>
                      </Row>
                    </Card>
                  </Tap>
                );
              })}
            </>
          );
        }}
      </Page>
      <PaySheet
        payment={payment}
        onPaid={() => { setPayment(null); setDone('paid'); void queryClient.invalidateQueries(); }}
        onClose={() => { setPayment(null); key.current = newKey(); }}
        cancelLabel={tr('Cancel renewal')}
        backLabel={tr('Back to summary')}
        heldNote={tr('The bank did not approve the payment. Nothing was charged.')}
      />
    </>
  );
}
