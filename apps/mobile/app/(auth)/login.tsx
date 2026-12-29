import { AuthTokensResponse, LoginChallenge, LoginSchema } from '@sportex/shared';
import { Button, colors, Input, SportexLogo, T, Tap, tr } from '@sportex/ui';
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, useZodForm } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { api, CLUB_SLUG, codeOf } from '@/lib/api';
import { go } from '@/lib/nav';
import { useAuth } from '@/store/auth';

export default function Login() {
  const insets = useSafeAreaInsets();
  const setAuth = useAuth((s) => s.setAuth);
  const [staff, setStaff] = useState(false);
  const [webOnly, setWebOnly] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const form = useZodForm(LoginSchema, { email: '', password: '', clubSlug: CLUB_SLUG });

  const enter = async (tokens: AuthTokensResponse) => {
    if (tokens.user.role !== 'MEMBER' && tokens.user.role !== 'COACH') {
      void api.post('/auth/logout', { refreshToken: tokens.refreshToken }).catch(() => {});
      setWebOnly(true);
      return;
    }
    await setAuth(tokens);
  };
  const login = useMutation({
    mutationFn: (input: { email: string; password: string; clubSlug: string }) => api.post<AuthTokensResponse | LoginChallenge>('/auth/login', input),
    onSuccess: (out) => ('otpRequired' in out ? setChallenge(out.challengeToken) : enter(out)),
  });
  const confirm = useMutation({
    mutationFn: () => api.post<AuthTokensResponse>('/auth/login/code', { challengeToken: challenge, code }),
    onSuccess: enter,
  });
  const submit = form.handleSubmit((input) => {
    setWebOnly(false);
    login.mutate(input);
  });
  const refused = codeOf(login.error) === 'AUTH_INVALID';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.navy }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
        <View style={{ paddingTop: insets.top + 42, paddingBottom: 90, alignItems: 'center', gap: 22, paddingHorizontal: 24 }}>
          <SportexLogo onDark width={160} />
          <T v="14M" c="onDarkMuted" center>{tr('Book courts, train and pay, all in one app')}</T>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.white, borderTopStartRadius: 28, borderTopEndRadius: 28, paddingHorizontal: 30, paddingTop: 30, paddingBottom: insets.bottom + 24, gap: 14 }}>
          {challenge ? (
            <>
              <View>
                <T v="22B" accessibilityRole="header">{tr('Enter your code')}</T>
                <T v="13M" c="steel">{tr('We sent a 6-digit code to your email. It works for 10 minutes.')}</T>
              </View>
              <Input label={tr('Login code')} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} value={code} onChangeText={setCode} testID="login-code" />
              <ErrorLine error={confirm.error} />
              <Button label={tr('Confirm')} onPress={() => confirm.mutate()} loading={confirm.isPending} disabled={code.length !== 6} testID="login-code-submit" />
              <Button label={tr('Back to log in')} kind="link" onPress={() => { setChallenge(null); setCode(''); confirm.reset(); }} />
            </>
          ) : (
            <>
              <View>
                <T v="22B" accessibilityRole="header">{staff ? tr('Staff log in') : tr('Log in')}</T>
                <T v="12M" c="steel">{staff ? tr('Use your club staff email') : tr('Use the email your club has on file')}</T>
              </View>
              <Field control={form.control} name="email" label={tr('Email')} placeholder={tr('Enter your email')} keyboardType="email-address" autoComplete="email" error={refused ? ' ' : undefined} />
              <Field control={form.control} name="password" label={tr('Password')} placeholder={tr('Enter your password')} password autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => void submit()} />
              <Tap onPress={() => go('/reset-password')} label={tr('Forgot password?')} hitSlop={10} style={{ alignSelf: 'flex-start' }} testID="forgot">
                <T v="13S" c="ink">{tr('Forgot password?')}</T>
              </Tap>
              {login.error ? <ErrorLine error={login.error} /> : webOnly ? (
                <T v="13S" c="red">{tr('Doctors, administrators and gate staff use the club console in a web browser.')}</T>
              ) : (
                <T v="12M" c="steel">{staff ? tr('Coaches use this app. Other staff use the club console.') : tr('We’ll recognise your membership type for you')}</T>
              )}
              <Button label={tr('Log in')} onPress={submit} loading={login.isPending} testID="login-submit" />
              {staff ? null : (
                <Button kind="link" label={tr('Don’t have an account?  Sign up')} onPress={() => go('/signup')} testID="signup-link" />
              )}
              <Button kind="link" label={staff ? tr('Back to member log in') : tr('Club staff? Log in with your staff email')} onPress={() => { setStaff(!staff); login.reset(); setWebOnly(false); form.reset(); }} testID="staff-link" />
            </>
          )}
          <View style={{ flex: 1 }} />
          <T v="12M" c="steel" center>{tr('© 2026 Sportex')}</T>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
