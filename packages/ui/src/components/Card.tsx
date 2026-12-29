import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radii, shadows } from '../tokens';

export interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'navy' | 'blue';
}

export function Card({ children, style, variant = 'default' }: CardProps) {
  return (
    <View
      style={[
        styles.card,
        variant === 'navy' && styles.navy,
        variant === 'blue' && styles.blue,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    ...shadows.card,
  },
  navy: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  blue: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
});
