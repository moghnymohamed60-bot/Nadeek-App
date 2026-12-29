import { fmtEgp } from '@sportex/shared';
import { Button, IconTile, Input, Row, Sheet, StateView, T, tr } from '@sportex/ui';
import React, { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { api, codeOf, errorText, isOffline } from '@/lib/api';
import type { Payment } from '@/types';

const digits = (v: string) => v.replace(/\D/g, '');
const cardShape = (v: string) => digits(v).slice(0, 19).replace(/(.{4})(?=.)/g, '$1 ');
const expiryShape = (v: string) => digits(v).slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');

/**
 * Takes one online payment to the end. The test provider asks for a card here. Paymob opens its own
 * secure page, and the app waits until the club's server has heard from the bank.
 */
export function PaySheet({
  payment, onPaid, onClose, cancelLabel = tr('Cancel booking'), backLabel = tr('Back to times'), heldNote = tr('The bank did not approve the payment. Nothing was charged and the slot is still held for 10 minutes.'),
}: {
  payment: Payment | null;
  onPaid: (payment: Payment) => void;
  /** The member gave up. `backLabel` and `cancelLabel` both end here. */
  onClose: () => void;
  cancelLabel?: string;
  backLabel?: string;
  heldNote?: string;
}) {
  const [step, setStep] = useState<'form' | 'invalid' | 'failed' | 'waiting' | 'ended'>('form');
  const [current, setCurrent] = useState<Payment | null>(null);
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paid = useRef(onPaid);
  paid.current = onPaid;

  const start = (p: Payment) => {
    setCurrent(p);
    setError(null);
    if (p.provider === 'MOCK') return setStep('form');
    setStep('waiting');
    if (p.checkoutUrl) void Linking.openURL(p.checkoutUrl);
  };
  useEffect(() => {
    if (payment) start(payment);
  }, [payment]);

  // Paymob tells the server, never the phone, so the app asks the server.
  useEffect(() => {
    if (!payment || !current || step !== 'waiting') return;
    const timer = setInterval(async () => {
      const now = await api.get<Payment>(`/payments/${current.id}`).catch(() => null);
      if (now?.status === 'SUCCEEDED') paid.current(now);
      else if (now?.status === 'FAILED') setStep('failed');
      else if (now?.status === 'REFUNDED') {
        setError(tr('Your hold had ended, so the payment was returned to you.'));
        setStep('ended');
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [payment, current, step]);

  const fail = (err: unknown) => {
    const code = codeOf(err);
    if (code === 'CARD_INVALID') setStep('invalid');
    else if (code === 'PAYMENT_FAILED') setStep('failed');
    else {
      setError(errorText(err));
      if (!isOffline(err)) setStep('ended');
    }
  };
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    await job().catch(fail);
    setBusy(false);
  };
  const pay = () =>
    run(async () => {
      const done = await api.post<Payment>(
        `/payments/${current!.id}/confirm-mock`,
        current!.method === 'WALLET' ? { walletPhone: digits(phone) } : { cardNumber: digits(card), expiry, cvv },
      );
      onPaid(done);
    });
  const retry = () => run(async () => start(await api.post<Payment>(`/payments/${current!.id}/retry`)));

  const problem = (title: string, message: string, action: string, onAction: () => void, leave: string) => (
    <View style={{ gap: 10 }}>
      <IconTile name="alert" bg="redTint" c="red" size={44} r={22} icon={24} />
      <T v="17S" accessibilityRole="header">{title}</T>
      <T v="14M" c="steel">{message}</T>
      {error && step === 'failed' ? <T v="13M" c="red">{error}</T> : null}
      <Button label={action} onPress={onAction} loading={busy} testID="pay-again" />
      <Button label={leave} kind="link" onPress={onClose} testID="pay-leave" />
    </View>
  );
  const wallet = current?.method === 'WALLET';

  return (
    <Sheet visible={!!payment} onClose={onClose} title={step === 'form' ? (wallet ? tr('Mobile wallet') : tr('Bank card')) : undefined}>
      {step === 'form' && current ? (
        <>
          {wallet ? (
            <Input label={tr('Wallet phone number')} placeholder="01xxxxxxxxx" keyboardType="phone-pad" value={phone} onChangeText={setPhone} testID="wallet-phone" />
          ) : (
            <>
              <Input label={tr('Card number')} placeholder="0000 0000 0000 0000" keyboardType="number-pad" autoComplete="cc-number" value={card} onChangeText={(v) => setCard(cardShape(v))} testID="card-number" />
              <Row align="flex-start">
                <View style={{ flex: 1 }}>
                  <Input label={tr('Expiry date')} placeholder={tr('MM/YY')} keyboardType="number-pad" autoComplete="cc-exp" value={expiry} onChangeText={(v) => setExpiry(expiryShape(v))} testID="card-expiry" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label={tr('Security code')} placeholder="CVV" keyboardType="number-pad" autoComplete="cc-csc" secureTextEntry maxLength={4} value={cvv} onChangeText={(v) => setCvv(digits(v))} testID="card-cvv" />
                </View>
              </Row>
            </>
          )}
          <T v="12M" c="steel">{tr('Test payment. No real money moves.')}</T>
          {error ? <T v="13S" c="red">{error}</T> : null}
          <Button label={tr('Pay {amount}', { amount: fmtEgp(current.amountEgp) })} onPress={pay} loading={busy} testID="pay-now" />
          <Button label={cancelLabel} kind="link" onPress={onClose} />
        </>
      ) : null}
      {step === 'invalid'
        ? wallet
          ? problem(tr('Check your wallet number'), tr('The phone number is not valid. Nothing was charged.'), tr('Edit wallet number'), () => setStep('form'), cancelLabel)
          : problem(tr('Check your card details'), tr('The card number, expiry date or security code is not valid. Nothing was charged.'), tr('Edit card details'), () => setStep('form'), cancelLabel)
        : null}
      {step === 'failed' ? problem(tr('Payment was not completed'), heldNote, tr('Try again'), retry, backLabel) : null}
      {step === 'ended' ? problem(tr('Payment was not completed'), error ?? '', backLabel, onClose, tr('Close')) : null}
      {step === 'waiting' ? (
        <View style={{ gap: 10 }}>
          <StateView mode="loading" />
          <T v="17S" center>{tr('Waiting for your payment')}</T>
          <T v="14M" c="steel" center>{tr('Finish the payment on the secure page. This screen updates by itself.')}</T>
          {current?.checkoutUrl ? <Button label={tr('Open the payment page again')} kind="secondary" onPress={() => void Linking.openURL(current.checkoutUrl!)} /> : null}
          <Button label={cancelLabel} kind="link" onPress={onClose} />
        </View>
      ) : null}
    </Sheet>
  );
}
