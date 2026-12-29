import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '../tokens';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Input } from './Input';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  description: string;
  bullets?: string[];
  safeLabel: string;
  destructiveLabel: string;
  requirePassword?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (password?: string) => void;
}

export function ConfirmDialog({
  visible,
  title,
  description,
  bullets,
  safeLabel,
  destructiveLabel,
  requirePassword = false,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [password, setPassword] = useState('');

  return (
    <BottomSheet visible={visible} onClose={onCancel}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {bullets && bullets.length > 0 ? (
        <View style={styles.bullets}>
          {bullets.map((b, idx) => (
            <Text key={idx} style={styles.bulletText}>
              •  {b}
            </Text>
          ))}
        </View>
      ) : null}

      {requirePassword ? (
        <Input
          label="Enter your password to confirm"
          placeholder="Password"
          isPassword
          value={password}
          onChangeText={setPassword}
        />
      ) : null}

      <View style={styles.actions}>
        <Button label={safeLabel} onPress={onCancel} variant="primary" />
        <Button
          label={destructiveLabel}
          onPress={() => onConfirm(requirePassword ? password : undefined)}
          variant="destructiveGhost"
          loading={loading}
          disabled={requirePassword && password.length === 0}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: typography.bold,
    fontSize: 20,
    fontWeight: '700',
    color: colors.navy,
  },
  description: {
    fontFamily: typography.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  bullets: {
    gap: 2,
  },
  bulletText: {
    fontFamily: typography.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  actions: {
    marginTop: 4,
    gap: 4,
  },
});
