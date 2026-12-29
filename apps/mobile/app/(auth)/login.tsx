import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ApiClientError,
  AuthTokensResponse,
  LoginInput,
  LoginSchema,
} from '@sportex/shared';
import { Button, Input, SportexLogo, colors, t, typography } from '@sportex/ui';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';

export default function LoginScreen() {
  const strings = t();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [staffMode, setStaffMode] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: '', password: '', clubSlug: 'gezira' },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    setSubmitting(true);
    try {
      const data = await api.post<AuthTokensResponse>('/auth/login', values, {
        skipAuth: true,
      });
      await setAuth(data);
      if (data.user.role === 'COACH') {
        router.replace('/(coach)/home');
      } else {
        router.replace('/(member)/home');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError(strings.common.offlineError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <SportexLogo variant="onDark" size="md" />
            <Text style={styles.heroSub}>{strings.auth.heroSubtitle}</Text>
          </View>

          <View style={styles.sheet}>
            <Text style={styles.title}>
              {staffMode ? 'Staff log in' : strings.auth.loginTitle}
            </Text>
            <Text style={styles.subtitle}>
              {staffMode
                ? 'Use your club staff email address'
                : strings.auth.loginSubtitle}
            </Text>

            {serverError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={styles.errorBannerText}>{serverError}</Text>
              </View>
            ) : null}

            <View style={styles.form}>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={strings.auth.emailLabel}
                    placeholder={
                      staffMode
                        ? 'name@coach.gezira.club'
                        : strings.auth.emailPlaceholder
                    }
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.email?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label={strings.auth.passwordLabel}
                    placeholder={strings.auth.passwordPlaceholder}
                    isPassword
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.password?.message}
                  />
                )}
              />

              <Pressable
                onPress={() => router.push('/(auth)/reset-password')}
                hitSlop={8}
                style={styles.forgotWrap}
                accessibilityRole="link"
              >
                <Text style={styles.forgotText}>
                  {strings.auth.forgotPassword}
                </Text>
              </Pressable>

              <Text style={styles.roleHint}>{strings.auth.roleHint}</Text>

              <Button
                label={strings.auth.loginButton}
                onPress={handleSubmit(onSubmit)}
                loading={submitting}
              />

              {!staffMode ? (
                <Pressable
                  onPress={() => router.push('/(auth)/signup')}
                  style={styles.linkRow}
                  accessibilityRole="link"
                >
                  <Text style={styles.signupText}>
                    {strings.auth.noAccount}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => setStaffMode((v) => !v)}
                style={styles.linkRow}
                accessibilityRole="button"
              >
                <Text style={styles.staffText}>
                  {staffMode
                    ? 'Club member? Log in as a member'
                    : strings.auth.staffLoginLink}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.copyright}>{strings.auth.copyright}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  scroll: {
    flexGrow: 1,
  },
  hero: {
    backgroundColor: colors.navy,
    paddingTop: 48,
    paddingBottom: 42,
    paddingHorizontal: 30,
    alignItems: 'center',
    gap: 14,
  },
  heroSub: {
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.onDarkMuted,
    textAlign: 'center',
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopStartRadius: 28,
    borderTopEndRadius: 28,
    paddingHorizontal: 30,
    paddingTop: 28,
    paddingBottom: 32,
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 22,
    fontWeight: '700',
    color: colors.navy,
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 18,
  },
  errorBanner: {
    backgroundColor: colors.redTint,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorBannerText: {
    fontFamily: typography.semiBold,
    fontSize: 13,
    color: colors.red,
  },
  form: {
    gap: 14,
  },
  forgotWrap: {
    minHeight: 36,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  forgotText: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  roleHint: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.muted,
  },
  linkRow: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signupText: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue,
  },
  staffText: {
    fontFamily: typography.semiBold,
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
  },
  copyright: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 24,
  },
});
