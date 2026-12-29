import { AuthTokensResponse, NewPasswordSchema, SignupVerifySchema } from '@sportex/shared';
import { Button, Card, Input, Note, SuccessScreen, T, tr } from '@sportex/ui';
import { useMutation } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AuthPage } from '@/components/auth-page';
import { Field, PasswordRules, useZodForm } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { Check } from '@/components/check';
import { api, CLUB_SLUG, codeOf } from '@/lib/api';
import { ageToday, fmtDate, memberType } from '@/lib/format';
import { back, replace } from '@/lib/nav';

interface Verified {
  verificationToken: string;
  record: { fullName: string; membershipNo: string; email: string; type: string; phone: string | null; birthDate: string; needsGuardian: boolean };
}

export default function Signup() {
  const [step, setStep] = useState<'verify' | 'code' | 'details' | 'done'>('verify');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [found, setFound] = useState<Verified | null>(null);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const form = useZodForm(SignupVerifySchema, { membershipNo: '', email: '', clubSlug: CLUB_SLUG });

  const verify = useMutation({
    mutationFn: (input: { membershipNo: string; email: string; clubSlug: string }) => api.post('/auth/signup/verify', input),
    onSuccess: () => { setStep('code'); setWait(60); },
  });
  const confirm = useMutation({
    mutationFn: () => api.post<Verified>('/auth/signup/confirm-otp', { ...form.getValues(), otp: code }),
    onSuccess: (out) => { setFound(out); setPhone(out.record.phone ?? ''); setStep('details'); },
  });
  const complete = useMutation({
    mutationFn: () => api.post<AuthTokensResponse>('/auth/signup/complete', { verificationToken: found!.verificationToken, password, phone: phone || undefined, guardianConsent: consent }),
    // The design ends at the log in screen, so the new session is closed again.
    onSuccess: (tokens) => { void api.post('/auth/logout', { refreshToken: tokens.refreshToken }).catch(() => {}); setStep('done'); },
  });
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (step === 'done') {
    return <SuccessScreen title={tr('Account created')} subtitle={tr('You can now log in with your email and password')} primary={tr('Go to log in')} onPrimary={() => replace('/login')} onDone={() => replace('/login')} />;
  }

  const title = (main: string, sub: string, good?: boolean) => (
    <View style={{ gap: 6 }}>
      <T v="24B" center accessibilityRole="header">{main}</T>
      <T v="14M" c={good ? 'ink' : 'steel'} center>{sub}</T>
    </View>
  );
  const login = (
    <Button kind="link" label={tr('Already have an account?  Log in')} onPress={() => replace('/login')} />
  );

  if (step === 'details' && found) {
    const r = found.record;
    const strong = NewPasswordSchema.safeParse(password).success;
    const fact = (label: string, value: string) => (
      <View style={{ width: '50%' }}>
        <T v="12M" c="steel">{label}</T>
        <T v="14S">{value}</T>
      </View>
    );
    return (
      <AuthPage logo={false} onBack={() => setStep('verify')}>
        {title(tr('Complete your account'), tr('Step 2 of 2  •  Membership verified ✓'), true)}
        <Card bg="tint" r={14} pad={14} style={{ borderWidth: 1, borderColor: '#176BFF' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
            {fact(tr('Full name'), r.fullName)}
            {fact(tr('Member ID'), r.membershipNo)}
            {fact(tr('Birth date'), fmtDate(r.birthDate))}
            {fact(tr('Age'), String(ageToday(r.birthDate)))}
            {fact(tr('Member type (automatic)'), memberType(r.type))}
          </View>
        </Card>
        <Input label={tr('Email')} value={r.email} editable={false} />
        <Input label={tr('Mobile number (optional)')} placeholder="+20" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
        <Input label={tr('Password')} placeholder={tr('Create a strong password')} password autoComplete="new-password" value={password} onChangeText={setPassword} testID="new-password" />
        <Input label={tr('Confirm password')} placeholder={tr('Re-enter your password')} password autoComplete="new-password" value={again} onChangeText={setAgain} error={again && again !== password ? tr('The passwords are not the same') : null} testID="repeat-password" />
        <PasswordRules value={password} />
        {r.needsGuardian ? (
          <Check value={consent} onChange={setConsent} testID="guardian-consent" label={tr('I am the parent or guardian of {name} and I agree that the club keeps this account and training data.', { name: r.fullName })} />
        ) : null}
        <ErrorLine error={complete.error} />
        <Button label={tr('Create account')} onPress={() => complete.mutate()} loading={complete.isPending} disabled={!strong || again !== password || (r.needsGuardian && !consent)} testID="create-account" />
      </AuthPage>
    );
  }

  if (step === 'code') {
    return (
      <AuthPage onBack={() => { setStep('verify'); setCode(''); confirm.reset(); }}>
        {title(tr('Check your email'), tr('We sent a 6-digit code to {email}', { email: form.getValues('email') }))}
        <Input label={tr('Verification code')} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} value={code} onChangeText={setCode} testID="otp" />
        <ErrorLine error={confirm.error} />
        <Button label={tr('Confirm code')} onPress={() => confirm.mutate()} loading={confirm.isPending} disabled={code.length !== 6} testID="otp-submit" />
        <Button kind="link" label={wait ? tr('Send a new code in {n} s', { n: wait }) : tr('Send a new code')} disabled={!!wait} loading={verify.isPending} onPress={form.handleSubmit((v) => verify.mutate(v))} />
      </AuthPage>
    );
  }

  const taken = codeOf(verify.error) === 'EMAIL_TAKEN';
  return (
    <AuthPage onBack={back}>
      {title(tr('Create your account'), tr('Step 1 of 2  •  Verify your club membership'))}
      <Field control={form.control} name="membershipNo" label={tr('Member ID')} placeholder={tr('Enter your member ID')} keyboardType="number-pad" />
      <Field control={form.control} name="email" label={tr('Email')} placeholder={tr('Enter the email your club has on file')} keyboardType="email-address" autoComplete="email" />
      {verify.error ? <Note tone="red">{taken ? tr('Email is already registered. Log in or use another email.') : codeOf(verify.error) === 'MEMBERSHIP_NOT_FOUND' ? tr('Member ID and email do not match our records') : <ErrorLine error={verify.error} />}</Note> : null}
      <Button label={tr('Verify membership')} onPress={form.handleSubmit((v) => verify.mutate(v))} loading={verify.isPending} testID="verify-membership" />
      {login}
    </AuthPage>
  );
}
