import { Button, colors, Row, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { hourRange, toggleHour } from '@/lib/booking';
import { addDays, dayParts, dots, fmtDay, fmtEgp, fmtHour, fmtLong, hours, ymdOf } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { SlotsView } from '@/types';

export default function Times() {
  const { courtId } = useLocalSearchParams<{ courtId: string }>();
  const [day, setDay] = useState(ymdOf(new Date()));
  const [picked, setPicked] = useState<number[]>([]);
  const q = useApi<SlotsView>(`/courts/${courtId}/slots?date=${day}`);
  // The court stays on screen while the times of another day load.
  const [seen, setSeen] = useState<SlotsView>();
  if (q.data && q.data !== seen) setSeen(q.data);
  const court = seen?.court;
  // An hour that somebody else has just taken drops out of the choice.
  const chosen = picked.every((h) => q.data?.slots.find((s) => s.hour === h)?.available) ? picked : [];
  const shown = q.data || q.isError ? q : ({ ...q, data: seen } as typeof q);

  return (
    <Page q={shown} title={court?.name ?? tr('Book facilities')} gap={16} footer={court ? (
      <Row>
        <View style={{ flex: 1 }}>
          <T v="16S">{chosen.length ? hourRange(chosen[0]!, chosen.length) : tr('No time selected')}</T>
          <T v="12M" c="steel">{chosen.length ? dots(hours(chosen.length), fmtEgp(court.pricePerHourEgp * chosen.length)) : tr('Choose at least one time')}</T>
        </View>
        <Button small label={tr('Continue')} disabled={!chosen.length} testID="continue" style={{ minWidth: 128 }}
          onPress={() => go(`/book/checkout?courtId=${courtId}&date=${day}&hour=${chosen[0]}&hours=${chosen.length}`)} />
      </Row>
    ) : null}>
      {(v) => {
        const days = Array.from({ length: 31 }, (_, i) => addDays(v.today, i)).filter((x) => x <= v.lastDay);
        return (
          <>
            <View style={{ gap: 8 }}>
              <Image source={picture(v.court.photoUrl, 'court-padel')} style={{ width: '100%', height: 150, borderRadius: 11 }} resizeMode="cover" accessibilityIgnoresInvertColors />
              <T v="12M" c="steel">{v.court.surface}</T>
              <T v="16S">{dots(tr('{n} players', { n: v.court.players }), tr('{price} / hour', { price: fmtEgp(v.court.pricePerHourEgp) }))}</T>
            </View>
            <View style={{ gap: 10 }}>
              <T v="16S" accessibilityRole="header">{tr('1. Choose a day')}</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -24 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 24 }}>
                {days.map((x) => {
                  const on = x === day;
                  const p = dayParts(x);
                  return (
                    <Tap key={x} onPress={() => { setDay(x); setPicked([]); }} label={fmtLong(x)} accessibilityState={{ selected: on }} testID={`day-${x}`}
                      style={{ height: 50, minWidth: 62, paddingHorizontal: 10, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? colors.blue : colors.border, backgroundColor: on ? colors.blue : colors.white }}>
                      <T v="14S" c={on ? 'white' : 'navy'}>{`${p.weekdayShort} ${p.date}`}</T>
                    </Tap>
                  );
                })}
              </ScrollView>
            </View>
            <View style={{ gap: 10 }}>
              <T v="16S" accessibilityRole="header">{tr('2. Choose times for {day}', { day: fmtDay(day) })}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4, opacity: q.data ? 1 : 0.4 }}>
                {v.slots.filter((s) => !s.past).map((s) => {
                  const on = chosen.includes(s.hour);
                  const label = on ? tr('Selected') : s.booked ? tr('Booked') : tr('Available');
                  return (
                    <View key={s.hour} style={{ width: '33.33%', padding: 4 }}>
                      <Tap onPress={() => (s.available && q.data ? setPicked(toggleHour(chosen, s.hour)) : undefined)} label={`${fmtHour(s.hour)}, ${label}`} accessibilityState={{ selected: on, disabled: !s.available || !q.data }} testID={`slot-${s.hour}`}
                        style={{ minHeight: 76, borderRadius: 13, padding: 12, gap: 6, borderWidth: 1, borderColor: s.available ? colors.blue : colors.border, backgroundColor: on ? colors.blue : s.available ? colors.white : '#E4EAEE' }}>
                        <T v="14S" c={on ? 'white' : s.available ? 'navy' : 'steel'} numberOfLines={1}>{fmtHour(s.hour)}</T>
                        <T v="12S" c={on ? 'white' : s.available ? 'ink' : 'steel'} numberOfLines={1}>{label}</T>
                      </Tap>
                    </View>
                  );
                })}
              </View>
              {v.slots.every((s) => s.past) ? <T v="14M" c="steel">{tr('The court is closed for today. Choose another day.')}</T> : null}
              <T v="12M" c="steel">{tr('Tap a time to select it, tap again to remove. Up to 5 hours in a row.')}</T>
            </View>
          </>
        );
      }}
    </Page>
  );
}
