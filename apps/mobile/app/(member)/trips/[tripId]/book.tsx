import { Button, Card, colors, Divider, Fact, Input, Note, Row, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { CheckBox } from '@/components/check';
import { ErrorLine, Page } from '@/components/page';
import { PayMethod } from '@/components/pay-method';
import { PaySheet } from '@/components/pay-sheet';
import { api, newKey, queryClient, useApi, useSend } from '@/lib/api';
import { fmtEgp, relationLabel } from '@/lib/format';
import { picture } from '@/lib/images';
import { finish } from '@/lib/nav';
import type { FamilyItem, List, Payment, Trip, TripBooking } from '@/types';
import { tripDays } from '../index';

interface Guest { id: string; fullName: string; membershipNo: string }

export default function BookTrip() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const trip = useApi<Trip>(`/trips/${tripId}`);
  const family = useApi<List<FamilyItem>>('/family');
  const [guests, setGuests] = useState<Guest[]>([]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [typed, setTyped] = useState('');
  const [method, setMethod] = useState<'CARD' | 'WALLET'>('CARD');
  const [held, setHeld] = useState<{ booking: TripBooking; payment: Payment } | null>(null);
  const key = useRef(newKey());

  const people = [
    ...(family.data?.items ?? []).map((m) => ({ id: m.memberId, name: m.isMe ? tr('{name} (You)', { name: m.fullName }) : m.fullName, who: m.isMe ? tr('Member') : relationLabel(m.relation, m.gender), no: m.membershipNo, isMe: m.isMe })),
    ...guests.map((g) => ({ id: g.id, name: g.fullName, who: tr('Guest'), no: g.membershipNo, isMe: false })),
  ].sort((a, b) => Number(b.isMe) - Number(a.isMe));
  // The member travels unless they untick themselves.
  const chosen = picked ?? people.filter((p) => p.isMe).map((p) => p.id);
  const choose = (ids: string[]) => { setPicked(ids); key.current = newKey(); };

  const find = useSend((membershipNo: string) => api.post<Guest>('/trips/guests/lookup', { membershipNo }), (g) => {
    if (!people.some((p) => p.id === g.id)) setGuests((list) => [...list, g]);
    if (!chosen.includes(g.id)) choose([...chosen, g.id]);
    setTyped('');
  });
  const book = useSend(
    () => api.post<{ booking: TripBooking; payment: Payment }>(`/trips/${tripId}/book`, { memberIds: chosen, method }, { idempotencyKey: key.current }),
    setHeld,
  );
  const leave = () => {
    const id = held?.booking.id;
    setHeld(null);
    key.current = newKey();
    if (id) void api.post(`/trips/bookings/${id}/cancel`).catch(() => {}).finally(() => queryClient.invalidateQueries());
  };
  const paid = () => {
    const id = held!.booking.id;
    setHeld(null);
    void queryClient.invalidateQueries();
    finish(`/trips/confirmed/${id}?new=1`);
  };

  return (
    <>
      <Page q={trip} title={tr('Book trip')} subtitle={trip.data ? `${tripDays(trip.data)} · ${trip.data.city}` : undefined} gap={12}>
        {(t) => {
          const total = t.pricePerPersonEgp * chosen.length;
          const tooMany = chosen.length > t.seatsLeft;
          return (
            <>
              <Card pad={14} r={16} gap={10}>
                <View><T v="17S" accessibilityRole="header">{tr('Who is joining?')}</T><T v="12M" c="steel">{tr('Select yourself and registered club members')}</T></View>
                {people.map((p) => {
                  const on = chosen.includes(p.id);
                  return (
                    <Tap key={p.id} onPress={() => choose(on ? chosen.filter((x) => x !== p.id) : [...chosen, p.id])} accessibilityRole="checkbox" accessibilityState={{ checked: on }} label={p.name} testID={`passenger-${p.no}`}>
                      <Row gap={10} style={{ borderWidth: 1, borderColor: on ? colors.blue : colors.border, backgroundColor: on ? '#F4F9FF' : colors.white, borderRadius: 12, padding: 14 }}>
                        <CheckBox on={on} />
                        <View style={{ flex: 1 }}><T v="14S">{p.name}</T><T v="12M" c="steel">{tr('{who}  -  Member ID {id}', { who: p.who, id: p.no })}</T></View>
                        <T v="14S" c="ink">{fmtEgp(t.pricePerPersonEgp)}</T>
                      </Row>
                    </Tap>
                  );
                })}
                <ErrorLine error={family.error} />
              </Card>
              <Card pad={14} r={16} gap={10}>
                <T v="16S">{tr('Add a registered friend or family member')}</T>
                <Row gap={10} align="flex-start">
                  <View style={{ flex: 1 }}><Input placeholder={tr('Enter member ID, e.g. 204530')} keyboardType="number-pad" value={typed} onChangeText={(v) => { setTyped(v); find.reset(); }} testID="guest-id" /></View>
                  <Button small label={tr('Verify')} disabled={typed.trim().length < 3} loading={find.isPending} onPress={() => find.mutate(typed.trim())} testID="guest-verify" />
                </Row>
                <ErrorLine error={find.error} />
                <Note tone="blue" icon="info">{tr('Guests must be registered club members')}</Note>
              </Card>
              <Card pad={14} r={16} gap={10}>
                <Image source={picture(t.imageUrl, 'trip-alexandria')} style={{ width: '100%', height: 120, borderRadius: 12 }} resizeMode="cover" accessibilityIgnoresInvertColors />
                <View><T v="16S">{t.title}</T><T v="12M" c="steel">{tripDays(t)}</T></View>
                <View>
                  <Fact label={tr('Passengers')} value={tr('{n} x {price}', { n: chosen.length, price: fmtEgp(t.pricePerPersonEgp) })} />
                  <Fact label={tr('Service fee')} value={fmtEgp(0)} />
                  <Divider />
                  <Row style={{ justifyContent: 'space-between', paddingTop: 10 }}><T v="14S">{tr('Total')}</T><T v="20B" c="ink" testID="trip-total">{fmtEgp(total)}</T></Row>
                </View>
                <T v="12S">{tr('Payment method')}</T>
                <PayMethod row value={method} onChange={(m) => { setMethod(m); key.current = newKey(); }} options={['CARD', 'WALLET'] as const} />
                <T v="12M" c="steel">{tr('The trip is paid in full at booking')}</T>
                {tooMany ? <T v="13S" c="red">{t.seatsLeft === 1 ? tr('Only 1 seat is left') : tr('Only {n} seats are left', { n: t.seatsLeft })}</T> : null}
                <ErrorLine error={book.error} />
                <Button small label={tr('Confirm booking - {amount}', { amount: fmtEgp(total) })} disabled={!chosen.length || tooMany} loading={book.isPending} onPress={() => book.mutate(undefined)} testID="pay-confirm" />
              </Card>
            </>
          );
        }}
      </Page>
      <PaySheet payment={held?.payment ?? null} onPaid={paid} onClose={leave} backLabel={tr('Back to the trip')} heldNote={tr('The bank did not approve the payment. Nothing was charged and your seats are still held for 10 minutes.')} />
    </>
  );
}
