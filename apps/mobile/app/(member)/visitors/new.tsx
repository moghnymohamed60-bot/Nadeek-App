import { CreateVisitorSchema } from '@sportex/shared';
import { Button, Card, colors, Screen, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { Field, FormDate, useZodForm } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { api, useSend } from '@/lib/api';
import { addDays, dayParts, fmtDate, fmtLong, fmtShort, ymdOf } from '@/lib/format';
import { back, replace } from '@/lib/nav';
import type { Invite } from '@/types';

export default function NewInvite() {
  // "Choose another date" opens the form with the visitor already filled in.
  const p = useLocalSearchParams<{ name?: string; nameAr?: string; born?: string }>();
  const today = ymdOf(new Date());
  const form = useZodForm(CreateVisitorSchema, { visitorName: p.name ?? '', visitorNameAr: p.nameAr ?? '', visitorBirthDate: p.born ?? '', visitorPhone: '', visitDate: '' });
  const send = useSend((v: object) => api.post<Invite>('/visitors', v), (out) => replace(`/visitors/${out.id}`));
  const date = form.watch('visitDate');
  const incomplete = !!Object.keys(form.formState.errors).length;

  return (
    <Screen title={tr('Invite a visitor')} onBack={back} gap={12}>
      <Card pad={16} r={16}>
        <T v="17S" accessibilityRole="header">{tr('1. Visitor details')}</T>
        <Field control={form.control} name="visitorName" label={tr('Full name (English)')} placeholder={tr('Enter full name')} autoCapitalize="words" />
        <Field control={form.control} name="visitorNameAr" label="الاسم بالكامل (عربي)" placeholder="اكتب الاسم بالكامل" style={{ textAlign: 'right' }} />
        <FormDate control={form.control} name="visitorBirthDate" label={tr('Date of birth')} birth />
        <Field control={form.control} name="visitorPhone" label={tr('Phone number')} placeholder="01xxxxxxxxx" keyboardType="phone-pad" />
      </Card>
      <Card pad={16} r={16} gap={12}>
        <View>
          <T v="17S" accessibilityRole="header">{tr('2. Choose the visit date')}</T>
          <T v="12S" c={form.formState.errors.visitDate ? 'red' : 'ink'}>{date ? tr('Selected: {day}', { day: `${dayParts(date).weekday}, ${fmtDate(date)}` }) : tr('No date selected')}</T>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {Array.from({ length: 31 }, (_, i) => addDays(today, i)).map((d) => {
            const on = d === date;
            return (
              <Tap key={d} onPress={() => form.setValue('visitDate', d, { shouldValidate: true })} label={fmtLong(d)} accessibilityState={{ selected: on }} testID={`day-${d}`}
                style={{ width: 73, height: 80, borderRadius: 12, borderWidth: 1, borderColor: on ? colors.blue : colors.border, backgroundColor: on ? colors.blue : colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                <T v="12S" c={on ? 'white' : 'steel'}>{dayParts(d).weekdayShort}</T>
                <T v="16S" c={on ? 'white' : 'navy'}>{fmtShort(d)}</T>
              </Tap>
            );
          })}
        </ScrollView>
      </Card>
      <Button small label={tr('Send request to club admin')} loading={send.isPending} onPress={form.handleSubmit((v) => send.mutate(v))} testID="send-invite" />
      <ErrorLine error={send.error} />
      {incomplete ? <T v="12M" c="red">{tr('Fill in the visitor details to continue')}</T> : null}
    </Screen>
  );
}
