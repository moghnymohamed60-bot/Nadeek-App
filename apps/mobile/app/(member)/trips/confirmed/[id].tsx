import { Button, Card, ConfirmDialog, SuccessScreen, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { dots, fmtEgp } from '@/lib/format';
import { finish } from '@/lib/nav';
import type { TripBooking } from '@/types';
import { tripDays } from '../index';

/** Right after paying this is the success screen. Opened later, it is the booking with its cancel button. */
export default function TripConfirmed() {
  const { id, new: fresh } = useLocalSearchParams<{ id: string; new?: string }>();
  const q = useApi<TripBooking>(`/trips/bookings/${id}`);
  const [asking, setAsking] = useState(false);
  const cancel = useSend(() => api.post(`/trips/bookings/${id}/cancel`), () => setAsking(false));
  const b = q.data;
  const lines = (x: TripBooking) => [
    dots(tripDays(x.trip), tr('Meeting point: {place}', { place: x.trip.meetingPoint })),
    ...x.passengers.map((p) => dots(p.isMe ? tr('{name} (You)', { name: p.fullName }) : p.fullName, tr('ID {id}', { id: p.membershipNo }))),
  ];

  if (fresh && b?.status === 'CONFIRMED') {
    return (
      <SuccessScreen
        title={tr('You’re all set')}
        subtitle={tr('Booking reference {code}', { code: b.refCode })}
        cardTitle={b.trip.title}
        cardLines={[...lines(b), tr('Total paid  {amount}', { amount: fmtEgp(b.totalPriceEgp) })]}
        primary={tr('View all trips')}
        onPrimary={() => finish('/trips')}
        secondary={tr('Back to services')}
        secondaryKind="secondary"
        onSecondary={() => finish('/services')}
        onDone={() => finish('/services')}
      />
    );
  }
  return (
    <Page q={q} title={tr('Trip booking')}>
      {(x) => {
        const off = x.status === 'CANCELLED';
        return (
          <Card pad={16} r={16}>
            <T v="12S" c={off ? 'red' : 'ink'} testID="trip-status">{off ? tr('Cancelled') : x.status === 'PENDING_PAYMENT' ? tr('Waiting for payment') : x.hasLeft ? tr('This trip has left') : tr('Confirmed booking')}</T>
            <View><T v="24B" accessibilityRole="header">{x.trip.title}</T><T v="14M" c="steel">{tr('Booking reference {code}', { code: x.refCode })}</T></View>
            <View style={{ gap: 4 }}>{lines(x).map((l) => <T key={l} v="14M">{l}</T>)}</View>
            <T v="16S">{off ? (x.refundEgp ? tr('{amount} will be back on your card within 5 working days', { amount: fmtEgp(x.refundEgp) }) : tr('No payment is refunded for this booking')) : tr('Total paid  {amount}', { amount: fmtEgp(x.totalPriceEgp) })}</T>
            <Button small label={tr('View all trips')} onPress={() => finish('/trips')} />
            {off || x.hasLeft ? null : <Button small kind="dangerLink" label={tr('Cancel trip booking')} onPress={() => setAsking(true)} testID="cancel-trip" />}
            <ConfirmDialog
              visible={asking}
              title={tr('Cancel this trip?')}
              message={x.refundIfCancelledEgp ? tr('You get {amount} back, because the trip leaves in more than 48 hours.', { amount: fmtEgp(x.refundIfCancelledEgp) }) : tr('The trip leaves in less than 48 hours, so the payment is not refunded.')}
              safe={tr('Keep booking')}
              action={tr('Cancel trip booking')}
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
