import { colors, T, Tap } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';

/** One choice out of a few, side by side in one white bar. */
export function Segmented<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: readonly (readonly [V, string])[]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="13S">{label}</T>
      <View style={{ flexDirection: 'row', gap: 4, padding: 3, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border }} accessibilityRole="radiogroup">
        {options.map(([key, text]) => {
          const on = key === value;
          return (
            <Tap key={key} onPress={() => onChange(key)} label={text} accessibilityRole="radio" accessibilityState={{ checked: on }} testID={`choice-${key}`}
              style={{ flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.navy : colors.white }}>
              <T v="14S" c={on ? 'white' : 'steel'}>{text}</T>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}
