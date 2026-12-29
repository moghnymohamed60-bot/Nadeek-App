import { AuthTokensResponse, NewPasswordSchema } from '@sportex/shared';
import { Button, Input, Screen, SuccessScreen, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { PasswordRules } from '@/components/form';
import { ErrorLine } from '@/components/page';
import { api, useSend } from '@/lib/api';
import { back } from '@/lib/nav';
import { useAuth } from '@/store/auth';

export default function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const save = useSend(
    () => api.post<AuthTokensResponse>('/auth/change-password', { currentPassword: current, newPassword: next }),
    (tokens) => void useAuth.getState().setAuth(tokens),
  );
  if (save.isSuccess) {
    return <SuccessScreen title={tr('Password changed')} subtitle={tr('Your other devices were logged out.')} primary={tr('Back to settings')} onPrimary={back} />;
  }
  return (
    <Screen title={tr('Change password')} onBack={back} gap={18}
      footer={<Button label={tr('Change password')} onPress={() => save.mutate(undefined)} loading={save.isPending} disabled={!current || !NewPasswordSchema.safeParse(next).success || next !== again} />}>
      <Input label={tr('Current password')} placeholder={tr('Enter your password')} password autoComplete="current-password" value={current} onChangeText={setCurrent} />
      <Input label={tr('New password')} placeholder={tr('Create a strong password')} password autoComplete="new-password" value={next} onChangeText={setNext} />
      <Input label={tr('Confirm password')} placeholder={tr('Re-enter your password')} password autoComplete="new-password" value={again} onChangeText={setAgain} error={again && again !== next ? tr('The passwords are not the same') : null} />
      <PasswordRules value={next} />
      <ErrorLine error={save.error} />
    </Screen>
  );
}
