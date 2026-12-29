import { colors, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';

export type Method = 'CARD' | 'WALLET' | 'CLUB';
const NAMES = { CARD: () => tr('Bank card'), WALLET: () => tr('Mobile wallet'), CLUB: () => tr('Pay at the club') };

/** The ways to pay, one of them chosen. */
export function PayMethod<M extends Method>({ value, onChange, options, row }: { value: M; onChange: (m: M) => void; options: readonly M[]; row?: boolean }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: row ? 'row' : 'column', gap: 10 }}>
      {options.map((m) => {
        const on = m === value;
        return (
          <Tap key={m} onPress={() => onChange(m)} accessibilityRole="radio" accessibilityState={{ checked: on }} label={NAMES[m]()} testID={`method-${m}`}
            style={[{ minHeight: 48, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: on ? colors.blue : colors.border, backgroundColor: on ? colors.tint : colors.white }, !!row && { flex: 1 }]}>
            <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: on ? colors.navy : colors.steel, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.navy }} /> : null}
            </View>
            <T v={row ? '13S' : '14S'}>{NAMES[m]()}</T>
          </Tap>
        );
      })}
    </View>
  );
}
