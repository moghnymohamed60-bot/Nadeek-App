import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radii, typography } from '../tokens';

export type ChipVariant = 'blueTint' | 'lime' | 'limeTint' | 'redTint' | 'neutral';

export interface ChipProps {
  label: string;
  variant?: ChipVariant;
  style?: ViewStyle;
}

const variantStyles: Record<ChipVariant, { bg: string; text: string }> = {
  blueTint: { bg: colors.tint, text: colors.ink },
  lime: { bg: colors.lime, text: colors.navy },
  limeTint: { bg: colors.limeTint, text: colors.limeDark },
  redTint: { bg: colors.redTint, text: colors.red },
  neutral: { bg: colors.bg, text: colors.steel },
};

export function Chip({ label, variant = 'blueTint', style }: ChipProps) {
  const palette = variantStyles[variant];
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.chip,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    fontWeight: '600',
  },
});
