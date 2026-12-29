import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '../tokens';
import { Button } from './Button';

export interface StateViewProps {
  mode: 'loading' | 'empty' | 'error';
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function StateView({ mode, title, message, onRetry }: StateViewProps) {
  if (mode === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
        <Text style={styles.message}>{message ?? 'Loading...'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.center}>
      <Text style={styles.title}>
        {title ?? (mode === 'error' ? 'Something went wrong' : 'Nothing here yet')}
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {mode === 'error' && onRetry ? (
        <View style={styles.retryWrap}>
          <Button label="Retry" onPress={onRetry} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 18,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
  },
  message: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.steel,
    textAlign: 'center',
  },
  retryWrap: {
    marginTop: 12,
    width: 160,
  },
});
