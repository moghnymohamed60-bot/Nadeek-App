import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiClientError } from '@sportex/shared';
import {
  BackButton,
  Button,
  Input,
  SuccessScreen,
  colors,
  typography,
} from '@sportex/ui';
import { api } from '../../src/lib/api';

type Step = 'request' | 'confirm' | 'done';

export default function ResetPasswordScreen() {
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (step === 'done') {
    return (
      <SuccessScreen
        title="Password updated"
        subtitle="You can now log in with your new password."
        primaryLabel="Back to log in"
        onPrimaryPress={() => router.replace('/(auth)/login')}
        secondary="none"
      />
    );
  }

  const handleRequest = async () => {
    setError(null);
    setLoading(true);
    try {
      await api.post(
        '/auth/password-reset/request',
        { email, clubSlug: 'gezira' },
        { skipAuth: true },
      );
      setStep('confirm');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to send reset email',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setError(null);
    setLoading(true);
    try {
      await api.post(
        '/auth/password-reset/confirm',
        { email, code, newPassword, clubSlug: 'gezira' },
        { skipAuth: true },
      );
      setStep('done');
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to reset password',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <BackButton onPress={() => router.back()} />
        <Text style={styles.title}>
          {step === 'request' ? 'Reset password' : 'Reset requested'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'request'
            ? 'Enter the email on your club account to receive a reset code.'
            : `Enter the 6-digit code sent to ${email} and choose a new password.`}
        </Text>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {step === 'request' ? (
          <View style={styles.form}>
            <Input
              label="Email"
              placeholder="Enter your email"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <Button
              label="Send reset code"
              onPress={handleRequest}
              loading={loading}
              disabled={!email}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <Input
              label="6-digit reset code"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />
            <Input
              label="New password"
              placeholder="At least 8 characters"
              isPassword
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <Button
              label="Update password"
              onPress={handleConfirm}
              loading={loading}
              disabled={code.length !== 6 || newPassword.length < 8}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 24, gap: 14 },
  title: {
    fontFamily: typography.bold,
    fontSize: 24,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.steel,
  },
  errorBanner: {
    backgroundColor: colors.redTint,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.red,
  },
  form: { gap: 16, marginTop: 8 },
});
