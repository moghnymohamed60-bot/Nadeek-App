import { Button, Card, ConfirmDialog, Row, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Done } from '@/components/done';
import { Page } from '@/components/page';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { hourRange } from '@/lib/booking';
import { dayOf, fmtEgp, fmtLong, hours } from '@/lib/format';
import { finish, replace } from '@/lib/nav';
import type { BookingDetails } from '@/types';

export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<BookingDetails>(`/bookings/${id}`);
  const [asking, setAsking] = useState(false);
  const cancel = useSend(() => api.post(`/bookings/${id}/cancel`), () => setAsking(false));
  const off = q.data?.status === 'CANCELLED';

  return (
    <Page q={q} title={off ? tr('Booking cancelled') : tr('Booking details')} right={off ? <Done onPress={() => finish('/services')} /> : undefined}>
      {(b) => {
        const wasPaid = b.payment?.status === 'SUCCEEDED' || b.payment?.status === 'REFUNDED';
        const started = new Date(b.startTime) <= new Date();
        const money = { paid: fmtEgp(b.depositEgp), due: fmtEgp(b.priceEgp - b.depositEgp) };
        const day = fmtLong(dayOf(b.bookingDate));
        const label = off ? tr('Cancelled') : b.status === 'PENDING_PAYMENT' ? tr('Waiting for payment') : started ? tr('Played') : tr('Confirmed booking');
        return (
          <Card pad={16} r={16} gap={12}>
            <T v="12S" c={off ? 'red' : 'ink'} testID="booking-status">{label}</T>
            {off ? <T v="14M" c="steel">{tr('Original reservation and payment details · not a new charge')}</T> : null}
            <T v="24B" accessibilityRole="header">{b.court.name}</T>
            <T v="16M">{tr('{day} • {length} booked', { day, length: hours(b.durationHours) })}</T>
            <T v="16M">{hourRange(b.startHour, b.durationHours)}</T>
            <T v="16S">{wasPaid ? tr('Deposit {paid} paid • {due} due at the club', money) : tr('The {paid} deposit was not paid', money)}</T>
            {b.players.length ? <T v="14M" c="steel">{tr('Joined by {names}', { names: b.players.join(', ') })}</T> : null}
            {off ? (
              <>
                <T v="16M">{b.refundEgp ? tr('Your slot is free again. The {amount} deposit will be back on your card within 5 working days', { amount: fmtEgp(b.refundEgp) }) : wasPaid ? tr('Your slot is free again. The deposit is not refunded this close to the start.') : tr('Your slot is free again. Nothing was charged.')}</T>
                <T v="14M" c="steel">{tr('Contact Club Admin for any applicable deposit adjustment')}</T>
              </>
            ) : null}
            <Row gap={10}>
              {off || started ? (
                <Button small label={tr('Book another')} style={{ flex: 1 }} onPress={() => replace('/book')} testID="book-again" />
              ) : (
                <Button small kind="secondary" label={tr('Cancel booking')} style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => setAsking(true)} testID="cancel-booking" />
              )}
              <Button small kind={off || started ? 'secondary' : 'primary'} label={tr('Back to services')} style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => finish('/services')} />
            </Row>
            <ConfirmDialog
              visible={asking}
              title={tr('Cancel this booking?')}
              message={`${b.court.name}  •  ${day}  •  ${hours(b.durationHours)}\n${!wasPaid ? '' : b.refundIfCancelledEgp
                ? tr('Your {amount} deposit is refunded if you cancel at least 24 hours before your slot.', { amount: money.paid })
                : tr('Your slot starts in less than 24 hours, so the {amount} deposit is not refunded.', { amount: money.paid })}`.trim()}
              safe={tr('Keep booking')}
              action={tr('Cancel booking')}
              loading={cancel.isPending}
              error={cancel.error ? errorText(cancel.error) : null}
              onClose={() => setAsking(false)}
              onConfirm={() => cancel.mutate(undefined)}
            />
          </Card>
        );
      }}
    </Page>
  );
}
