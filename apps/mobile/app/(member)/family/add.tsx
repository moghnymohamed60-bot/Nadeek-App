import { FamilyLookupSchema } from '@sportex/shared';
import { Button, Card, colors, Pill, Row, Screen, SuccessScreen, T, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Field, FormDate, useZodForm } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { api, useSend } from '@/lib/api';
import { dots, fmtDate, memberType } from '@/lib/format';
import { back, finish } from '@/lib/nav';
import type { FoundMember, Relation } from '@/types';

export default function AddFamily() {
  const form = useZodForm(FamilyLookupSchema, { identifier: '', birthDate: '' });
  const [relation, setRelation] = useState<Relation | null>(null);
  const verify = useSend((v: { identifier: string; birthDate: string }) => api.post<FoundMember>('/family/lookup', v));
  const add = useSend(() => api.post<FoundMember>('/family', { ...form.getValues(), relation }));
  const typed = form.watch();
  // Changing the ID or the date asks for a new check.
  const checked = verify.variables;
  const found = verify.data && checked?.identifier === typed.identifier.trim() && checked.birthDate === typed.birthDate ? verify.data : null;

  if (add.data) {
    return (
      <SuccessScreen
        title={tr('{name} was added', { name: add.data.fullName })}
        subtitle={tr('You can renew and register for them now. Their training record opens once the club confirms the family link.')}
        primary={tr('Back to family membership')}
        onPrimary={() => finish('/family')}
        onDone={() => finish('/family')}
      />
    );
  }
  const relations: [Relation, string][] = [['CHILD', tr('Child')], ['SPOUSE', tr('Husband or wife')], ['PARENT', tr('Parent')], ['SIBLING', tr('Brother or sister')]];
  const fact = (label: string, value: string) => (
    <Row align="flex-start"><T v="12M" c="steel" style={{ width: 100 }}>{label}</T><T v="14S" flex>{value}</T></Row>
  );
  return (
    <Screen title={tr('Add family member')} onBack={back}>
      <Card pad={16} r={16}>
        <T v="20B" accessibilityRole="header">{tr('Verify the family member')}</T>
        <Field control={form.control} name="identifier" label={tr('Member ID or national ID')} placeholder={tr('Enter member ID')} keyboardType="number-pad" />
        <FormDate control={form.control} name="birthDate" label={tr('Date of birth')} birth />
        {found ? (
          <>
            <View style={{ backgroundColor: colors.tint, borderWidth: 1, borderColor: colors.blue, borderRadius: 12, padding: 14, gap: 8 }}>
              <T v="14S" c="ink">{tr('✓ Member found')}</T>
              {fact(tr('Name'), found.fullName)}
              {fact(tr('Birth date'), dots(fmtDate(found.birthDate), tr('Age {n}', { n: found.age })))}
              {fact(tr('Member type'), memberType(found.type))}
            </View>
            <T v="13S">{tr('Who are they to you?')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {relations.map(([key, label]) => <Pill key={key} label={label} selected={relation === key} onPress={() => setRelation(key)} />)}
            </View>
            <ErrorLine error={add.error} />
            <Button small label={tr('Add to my family')} disabled={!relation} loading={add.isPending} onPress={() => add.mutate(undefined)} testID="add-confirm" />
          </>
        ) : (
          <>
            <ErrorLine error={verify.error} />
            <Button small label={tr('Verify')} loading={verify.isPending} onPress={form.handleSubmit((v) => verify.mutate(v))} testID="verify" />
          </>
        )}
      </Card>
    </Screen>
  );
}
