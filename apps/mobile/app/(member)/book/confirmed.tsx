import { SuccessScreen, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dayOf, fmtEgp, fmtLong, hours } from '@/lib/format';
import { finish, replace } from '@/lib/nav';
import type { BookingDetails } from '@/types';

export default function Confirmed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<BookingDetails>(`/bookings/${id}`);
  const b = q.data;
  if (!b) return <Page q={q}>{() => null}</Page>;
  return (
    <SuccessScreen
      title={tr('Your court is booked')}
      cardTitle={b.court.name}
      cardLines={[
        `${fmtLong(dayOf(b.bookingDate))}  •  ${hours(b.durationHours)}`,
        tr('Deposit {paid} paid  •  {due} due at the club', { paid: fmtEgp(b.depositEgp), due: fmtEgp(b.priceEgp - b.depositEgp) }),
      ]}
      primary={tr('Done')}
      onPrimary={() => finish('/services')}
      secondary={tr('Manage booking')}
      onSecondary={() => replace(`/bookings/${b.id}`)}
    />
  );
}
