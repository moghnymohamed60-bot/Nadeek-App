import { NewPasswordSchema, PasswordResetRequestSchema } from '@sportex/shared';
import { Button, Card, Input, SuccessScreen, T, tr } from '@sportex/ui';
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { AuthPage } from '@/components/auth-page';
import { Field, PasswordRules, useZodForm } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { api, CLUB_SLUG } from '@/lib/api';
import { back, replace } from '@/lib/nav';

export default function ResetPassword() {
  const [step, setStep] = useState<'ask' | 'sent' | 'new' | 'done'>('ask');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const form = useZodForm(PasswordResetRequestSchema, { email: '', clubSlug: CLUB_SLUG });
  const send = useMutation({ mutationFn: (v: { email: string; clubSlug: string }) => api.post('/auth/password-reset/request', v), onSuccess: () => setStep('sent') });
  const change = useMutation({
    mutationFn: () => api.post('/auth/password-reset/confirm', { ...form.getValues(), code, newPassword: password }),
    onSuccess: () => setStep('done'),
  });

  if (step === 'done') {
    return <SuccessScreen title={tr('Password changed')} subtitle={tr('Log in with your new password. Other devices were logged out.')} primary={tr('Go to log in')} onPrimary={() => replace('/login')} />;
  }
  return (
    <AuthPage onBack={() => (step === 'ask' ? back() : setStep(step === 'new' ? 'sent' : 'ask'))}>
      <Card r={16} pad={24}>
        <T v="12S" c="ink">{tr('Member access')}</T>
        {step === 'ask' ? (
          <>
            <T v="24B" accessibilityRole="header">{tr('Forgot your password?')}</T>
            <T v="16M">{tr('Use the email linked to your membership to request a password reset')}</T>
            <Field control={form.control} name="email" label={tr('Registered email account')} placeholder="member@example.com" keyboardType="email-address" autoComplete="email" />
            <ErrorLine error={send.error} />
            <Button small label={tr('Send reset code')} onPress={form.handleSubmit((v) => send.mutate(v))} loading={send.isPending} testID="send-reset" />
            <Button small label={tr('Back to log in')} kind="secondary" onPress={() => replace('/login')} />
          </>
        ) : step === 'sent' ? (
          <>
            <T v="24B" accessibilityRole="header">{tr('Check your email')}</T>
            <T v="16M">{tr('If the details match a member account, a reset code will be sent to its registered email')}</T>
            <T v="14M" c="steel">{tr('For your privacy, this message is the same whether or not the account exists')}</T>
            <Button small label={tr('Enter the code')} onPress={() => setStep('new')} testID="have-code" />
            <Button small label={tr('Back to log in')} kind="secondary" onPress={() => replace('/login')} />
            <Button small label={tr('Try another email')} kind="link" onPress={() => { form.reset(); setStep('ask'); }} />
            <T v="14M" c="steel">{tr('The code expires in 30 minutes. Check your spam folder if it doesn’t arrive')}</T>
          </>
        ) : (
          <>
            <T v="24B" accessibilityRole="header">{tr('Choose a new password')}</T>
            <Input label={tr('Reset code')} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} value={code} onChangeText={setCode} testID="reset-code" />
            <Input label={tr('New password')} placeholder={tr('Create a strong password')} password autoComplete="new-password" value={password} onChangeText={setPassword} testID="new-password" />
            <Input label={tr('Confirm password')} placeholder={tr('Re-enter your password')} password autoComplete="new-password" value={again} onChangeText={setAgain} error={again && again !== password ? tr('The passwords are not the same') : null} testID="repeat-password" />
            <PasswordRules value={password} />
            <ErrorLine error={change.error} />
            <Button small label={tr('Change password')} onPress={() => change.mutate()} loading={change.isPending} disabled={code.length !== 6 || !NewPasswordSchema.safeParse(password).success || again !== password} testID="reset-submit" />
          </>
        )}
      </Card>
    </AuthPage>
  );
}
