import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../tokens';

export interface SportexLogoProps {
  variant?: 'onDark' | 'onLight';
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function SportexLogo({
  variant = 'onDark',
  showTagline = false,
  size = 'md',
}: SportexLogoProps) {
  const textColor = variant === 'onDark' ? colors.onDarkText : colors.navy;
  const loopBorder = variant === 'onDark' ? colors.lime : colors.blue;
  const scale = size === 'sm' ? 0.8 : size === 'lg' ? 1.25 : 1;

  return (
    <View style={styles.container} accessibilityLabel="Sportex Track Loop Logo">
      <View style={[styles.row, { gap: 8 * scale }]}>
        {/* Track Loop Emblem */}
        <View
          style={[
            styles.trackLoop,
            {
              width: 48 * scale,
              height: 32 * scale,
              borderRadius: 16 * scale,
              borderColor: loopBorder,
              borderWidth: 3.5 * scale,
            },
          ]}
        >
          <View
            style={[
              styles.innerDot,
              {
                width: 8 * scale,
                height: 8 * scale,
                borderRadius: 4 * scale,
                backgroundColor: variant === 'onDark' ? colors.blue : colors.lime,
              },
            ]}
          />
        </View>
        <Text
          style={[
            styles.wordmark,
            {
              color: textColor,
              fontSize: 26 * scale,
            },
          ]}
        >
          Sportex
        </Text>
      </View>
      {showTagline && (
        <Text
          style={[
            styles.tagline,
            { color: variant === 'onDark' ? colors.onDarkMuted : colors.steel },
          ]}
        >
          Your club. One loop.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackLoop: {
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingEnd: 6,
  },
  innerDot: {},
  wordmark: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  tagline: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '500',
  },
});
