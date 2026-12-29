import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors } from '../tokens';

export interface BackButtonProps {
  onPress: () => void;
  style?: ViewStyle;
  variant?: 'light' | 'dark';
}

export function BackButton({ onPress, style, variant = 'light' }: BackButtonProps) {
  const isDark = variant === 'dark';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        isDark ? styles.dark : styles.light,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.arrow, { color: isDark ? colors.white : colors.navy }]}>
        ‹
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  light: {
    backgroundColor: colors.white,
    borderColor: colors.cardBorder,
  },
  dark: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.2)',
  },
  pressed: {
    opacity: 0.75,
  },
  arrow: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '600',
    marginTop: -2,
  },
});
