import { Button, Card, IconName, IconTile, Note, Row, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Image, View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dots, fmtEgp } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { Trip } from '@/types';
import { Seats, tripDays, tripLength } from '../index';

export default function TripDetails() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const q = useApi<Trip>(`/trips/${tripId}`);
  const fact = (icon: IconName, label: string, value: string) => (
    <Row gap={10} style={{ width: '50%', paddingVertical: 8, paddingEnd: 6 }}>
      <IconTile name={icon} r={20} />
      <View style={{ flex: 1 }}><T v="12M" c="steel">{label}</T><T v="14S">{value}</T></View>
    </Row>
  );
  return (
    <Page q={q} title={q.data?.title ?? tr('Book a trip')} subtitle={q.data ? dots(tripDays(q.data), tripLength(q.data)) : undefined} gap={12}>
      {(t) => (
        <>
          <Image source={picture(t.imageUrl, 'trip-alexandria')} style={{ width: '100%', height: 143, borderRadius: 16 }} resizeMode="cover" accessibilityIgnoresInvertColors />
          <Card pad={16} r={16} gap={10}>
            <T v="17S" accessibilityRole="header">{tr('About this trip')}</T>
            <T v="14M" c="steel">{t.description}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {fact('calendar', tr('Date'), tripDays(t))}
              {fact('clock', tr('Departure'), t.departureTime)}
              {fact('returnArrow', tr('Return'), t.returnTime)}
              {fact('pin', tr('Meeting point'), t.meetingPoint)}
            </View>
            {t.highlights.length ? (
              <>
                <T v="16S">{tr('What’s included')}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
                  {t.highlights.map((h) => <T key={h} v="12M" style={{ width: '50%', paddingEnd: 10 }}>{`✓  ${h}`}</T>)}
                </View>
              </>
            ) : null}
          </Card>
          <Card pad={16} r={16} gap={10}>
            <View><T v="12M" c="steel">{tr('Price per person')}</T><T v="28B" c="ink">{fmtEgp(t.pricePerPersonEgp)}</T></View>
            <Seats left={t.seatsLeft} />
            <T v="12M" c="steel">{`${tripLength(t)}  -  ${tripDays(t)}`}</T>
            <Note tone="blue" icon="family" title={tr('Book for family and friends')}>{tr('Guests must be registered club members. You will add them by member ID.')}</Note>
            <Button small label={t.seatsLeft ? tr('Book this trip') : tr('Trip is full')} disabled={!t.seatsLeft} onPress={() => go(`/trips/${tripId}/book`)} testID="book-trip" />
            <T v="12M" c="steel" center>{tr('Pay now, free cancellation up to 48 hours before departure')}</T>
          </Card>
        </>
      )}
    </Page>
  );
}
