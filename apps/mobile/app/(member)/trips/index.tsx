import { Badge, Card, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { Image, View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { dayParts, dots, fmtDay, fmtEgp, joinNames } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { List, Trip } from '@/types';

export function tripDays(t: Trip) {
  const a = fmtDay(t.startDate);
  const b = fmtDay(t.endDate);
  const same = t.startDate.slice(0, 7) === t.endDate.slice(0, 7);
  return t.days === 1 ? a : `${same ? a.split(' ').slice(0, 2).join(' ') : a} – ${b}`;
}
export const tripLength = (t: Trip) => (t.days === 1 ? tr('1 day') : tr('{n} days', { n: t.days }));
export const Seats = ({ left }: { left: number }) => (
  <Badge label={left === 0 ? tr('Trip is full') : left === 1 ? tr('1 seat left') : tr('{n} seats left', { n: left })} bg={left ? 'limeTint' : 'redTint'} c={left ? 'limeDark' : 'red'} />
);

export default function Trips() {
  const q = useApi<List<Trip>>('/trips');
  return (
    <Page q={q} title={tr('Book a trip')} gap={12}>
      {({ items }) => {
        if (!items.length) return <StateView mode="empty" icon="trip" title={tr('No trips planned')} message={tr('New club trips appear here as soon as they open.')} />;
        const months = [...new Set(items.map((t) => dayParts(t.startDate).month))];
        return (
          <>
            <T v="14M" c="steel">{tr('Club trips in {months}', { months: joinNames(months) })}</T>
            {items.map((t) => (
              <Tap key={t.id} onPress={() => go(`/trips/${t.id}`)} label={`${t.title}, ${tripDays(t)}, ${fmtEgp(t.pricePerPersonEgp)}`} testID={`trip-${t.city}`}>
                <Card pad={14} r={16} gap={10}>
                  <Image source={picture(t.imageUrl, 'trip-alexandria')} style={{ width: '100%', height: 133, borderRadius: 12 }} resizeMode="cover" accessibilityIgnoresInvertColors />
                  <View><T v="16S">{t.title}</T><T v="12M" c="steel">{dots(tripDays(t), tripLength(t))}</T></View>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View><T v="17S" c="ink">{fmtEgp(t.pricePerPersonEgp)}</T><T v="12M" c="steel">{tr('per person')}</T></View>
                    <Seats left={t.seatsLeft} />
                  </Row>
                </Card>
              </Tap>
            ))}
          </>
        );
      }}
    </Page>
  );
}
