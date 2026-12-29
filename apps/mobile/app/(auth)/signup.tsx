import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ApiClientError,
  AuthTokensResponse,
} from '@sportex/shared';
import {
  BackButton,
  Button,
  Input,
  SuccessScreen,
  colors,
  typography,
} from '@sportex/ui';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';

type Step = 'verify' | 'otp' | 'details' | 'success';

export default function SignupScreen() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [step, setStep] = useState<Step>('verify');
  const [membershipNo, setMembershipNo] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (step === 'success') {
    return (
      <SuccessScreen
        title="Account created"
        subtitle="Welcome to Sportex. Your membership is now linked."
        cardTitle={fullName}
        cardDetails={`Membership ${membershipNo}  •  ${email}`}
        primaryLabel="Go to Home"
        onPrimaryPress={() => router.replace('/(member)/home')}
        secondary="none"
      />
    );
  }

  const handleVerify = async () => {
    setError(null);
    setLoading(true);
    try {
      await api.post(
        '/auth/signup/verify',
        { membershipNo, email, clubSlug: 'gezira' },
        { skipAuth: true },
      );
      setStep('otp');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to verify membership',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ verificationToken: string }>(
        '/auth/signup/confirm-otp',
        { membershipNo, email, otp, clubSlug: 'gezira' },
        { skipAuth: true },
      );
      setVerificationToken(res.verificationToken);
      setStep('details');
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Invalid verification code',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    setError(null);
    setLoading(true);
    try {
      const data = await api.post<AuthTokensResponse>(
        '/auth/signup/complete',
        { verificationToken, fullName, phone, password },
        { skipAuth: true },
      );
      await setAuth(data);
      setStep('success');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to complete registration',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <BackButton
            onPress={() => {
              if (step === 'otp') setStep('verify');
              else if (step === 'details') setStep('otp');
              else router.back();
            }}
          />
          <Text style={styles.stepLabel}>
            {step === 'verify'
              ? 'Step 1 of 3'
              : step === 'otp'
                ? 'Step 2 of 3'
                : 'Step 3 of 3'}
          </Text>
        </View>

        <Text style={styles.title}>
          {step === 'verify'
            ? 'Verify membership'
            : step === 'otp'
              ? 'Enter verification code'
              : 'Complete your profile'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'verify'
            ? 'Enter your club membership number and email address'
            : step === 'otp'
              ? `We sent a 6-digit code to ${email}`
              : 'Set your name, phone number, and password'}
        </Text>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {step === 'verify' && (
          <View style={styles.form}>
            <Input
              label="Membership number"
              placeholder="e.g. GZ-10099"
              autoCapitalize="characters"
              value={membershipNo}
              onChangeText={setMembershipNo}
            />
            <Input
              label="Email"
              placeholder="Enter your email"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <Button
              label="Send verification code"
              onPress={handleVerify}
              loading={loading}
              disabled={!membershipNo || !email}
            />
          </View>
        )}

        {step === 'otp' && (
          <View style={styles.form}>
            <Input
              label="6-digit code"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              value={otp}
              onChangeText={setOtp}
            />
            <Button
              label="Verify code"
              onPress={handleConfirmOtp}
              loading={loading}
              disabled={otp.length !== 6}
            />
          </View>
        )}

        {step === 'details' && (
          <View style={styles.form}>
            <Input
              label="Full name"
              placeholder="Enter your full name"
              value={fullName}
              onChangeText={setFullName}
            />
            <Input
              label="Phone number"
              placeholder="+20 10..."
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            <Input
              label="Password"
              placeholder="At least 8 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <Button
              label="Create account"
              onPress={handleComplete}
              loading={loading}
              disabled={!fullName || !phone || password.length < 8}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 24, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  stepLabel: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.steel,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 24,
    fontWeight: '700',
    color: colors.navy,
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.steel,
    marginBottom: 8,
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
