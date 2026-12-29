import { colors, T, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';

export function ResultTile({ us, them }: { us: number; them: number }) {
  const [word, bg, c] = us > them ? (['W', 'greenTint', 'green'] as const) : us < them ? (['L', 'redTint', 'red'] as const) : (['D', 'greyTint', 'steel'] as const);
  return (
    <View accessible accessibilityLabel={us > them ? tr('Won') : us < them ? tr('Lost') : tr('Draw')} style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors[bg], alignItems: 'center', justifyContent: 'center' }}>
      <T v="14B" c={c}>{tr(word)}</T>
    </View>
  );
}

export const shortTeam = (name: string) => name.replace(/ U\d+$/, '');
