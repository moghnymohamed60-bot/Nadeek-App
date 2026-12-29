import { Button, Card, colors, Fact, Row, T, Toggle, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { PayMethod } from '@/components/pay-method';
import { PaySheet } from '@/components/pay-sheet';
import { api, codeOf, newKey, queryClient, useApi, useSend } from '@/lib/api';
import { hourRange } from '@/lib/booking';
import { dayParts, fmtDate, fmtEgp } from '@/lib/format';
import { back, finish } from '@/lib/nav';
import type { Booking, Payment, Profile, SlotsView } from '@/types';

export default function Checkout() {
  const p = useLocalSearchParams<{ courtId: string; date: string; hour: string; hours: string }>();
  const hour = Number(p.hour);
  const count = Number(p.hours);
  const q = useApi<SlotsView>(`/courts/${p.courtId}/slots?date=${p.date}`);
  const me = useApi<Profile>('/members/me/profile');
  const [method, setMethod] = useState<'CARD' | 'WALLET'>('CARD');
  const [openSpots, setOpenSpots] = useState(false);
  const [held, setHeld] = useState<{ booking: Booking; payment: Payment } | null>(null);
  const key = useRef(newKey());

  const book = useSend(
    () => api.post<{ booking: Booking; payment: Payment }>('/bookings', { courtId: p.courtId, bookingDate: p.date, startHour: hour, durationHours: count, openSpots, method }, { idempotencyKey: key.current }),
    setHeld,
  );
  // Giving up frees the slot at once instead of after ten minutes.
  const leave = () => {
    const id = held?.booking.id;
    setHeld(null);
    if (id) void api.post(`/bookings/${id}/cancel`).catch(() => {}).finally(() => queryClient.invalidateQueries());
    back();
  };
  const paid = () => {
    const id = held!.booking.id;
    setHeld(null);
    void queryClient.invalidateQueries();
    finish(`/book/confirmed?id=${id}`);
  };
  const court = q.data?.court;
  const total = court ? court.pricePerHourEgp * count : 0;
  const deposit = court ? Math.ceil((total * court.depositPercent) / 100) : 0;

  return (
    <>
      <Page q={q} title={tr('Confirm booking')} gap={12} footer={court ? (
        <>
          <ErrorLine error={book.error} />
          {book.error && codeOf(book.error) === 'SLOT_TAKEN' ? (
            <Button label={tr('Choose another time')} onPress={back} testID="other-time" />
          ) : (
            <Button label={tr('Pay {amount} & Confirm', { amount: fmtEgp(deposit) })} loading={book.isPending} onPress={() => book.mutate(undefined)} testID="pay-confirm" />
          )}
        </>
      ) : null}>
        {({ court: c }) => (
          <>
            <Card pad={16} r={16} gap={0}>
              <T v="20B" accessibilityRole="header">{c.name}</T>
              <Fact label={tr('Date')} value={`${dayParts(p.date).weekdayShort} ${fmtDate(p.date)}`} />
              <Fact label={tr('Time slots')} value={hourRange(hour, count)} />
              <Fact label={tr('Booked by')} value={me.data ? tr('{name} • ID {id}', { name: me.data.fullName, id: me.data.membershipNo }) : '…'} />
              <Fact label={tr('Players')} value={c.players} />
              <Fact label={tr('Total')} value={tr('{amount}  ({n} h)', { amount: fmtEgp(total), n: count })} />
              <Fact label={tr('Each player')} value={tr('about {amount}', { amount: fmtEgp(total / c.players) })} />
            </Card>
            <Card pad={16} r={16} gap={12}>
              <T v="17S" accessibilityRole="header">{tr('Payment')}</T>
              <View style={{ backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.blue, borderRadius: 11, padding: 14, gap: 4 }}>
                <T v="16S">{tr('Deposit now: {amount}', { amount: fmtEgp(deposit) })}</T>
                <T v="12M" c="steel">{tr('Pay the remaining {amount} at the club', { amount: fmtEgp(total - deposit) })}</T>
              </View>
              <PayMethod row value={method} onChange={setMethod} options={['CARD', 'WALLET'] as const} />
              <Row>
                <View style={{ flex: 1 }}>
                  <T v="14S">{tr('Need more players?')}</T>
                  <T v="12M" c="steel">{tr('Post open spots so other members can join')}</T>
                </View>
                <Toggle value={openSpots} onChange={setOpenSpots} label={tr('Need more players?')} />
              </Row>
              <T v="12S" c="steel">{tr('Free cancellation within 10 minutes')}</T>
            </Card>
          </>
        )}
      </Page>
      <PaySheet payment={held?.payment ?? null} onPaid={paid} onClose={leave} />
    </>
  );
}
