import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { ConfirmMockPaymentInput, ErrorCodes } from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { PaymentProvider } from './payment-provider.interface';

const cardInvalid = () =>
  new AppException(
    ErrorCodes.CARD_INVALID,
    'The card number, expiry date or security code is not valid. Nothing was charged.',
    HttpStatus.BAD_REQUEST,
  );

function passesLuhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    sum += n;
  }
  return sum % 10 === 0;
}

/** Development provider. Card details are checked in memory and never stored or logged. */
@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'MOCK' as const;

  async createIntent(params: { paymentId: string }) {
    return { providerRef: `mock_${params.paymentId}_${randomUUID().slice(0, 8)}` };
  }

  async refund() {
    return { refundRef: `mock_refund_${randomUUID()}` };
  }

  validate(method: 'CARD' | 'WALLET' | 'CLUB', input: ConfirmMockPaymentInput, now = new Date()) {
    let digits = '';
    if (method === 'WALLET') {
      digits = (input.walletPhone ?? '').replace(/\s+/g, '');
      if (!/^01\d{9}$/.test(digits)) {
        throw new AppException(
          ErrorCodes.CARD_INVALID,
          'Enter the 11-digit mobile number of your wallet',
          HttpStatus.BAD_REQUEST,
        );
      }
    } else {
      digits = (input.cardNumber ?? '').replace(/\s+/g, '');
      const expiry = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(input.expiry ?? '');
      if (!/^\d{16}$/.test(digits) || !passesLuhn(digits)) throw cardInvalid();
      if (!expiry || !/^\d{3,4}$/.test(input.cvv ?? '')) throw cardInvalid();
      const endOfMonth = new Date(Date.UTC(2000 + Number(expiry[2]), Number(expiry[1]), 1));
      if (endOfMonth <= now) throw cardInvalid();
    }
    if (digits.endsWith('0002')) {
      throw new AppException(
        ErrorCodes.PAYMENT_FAILED,
        'The bank did not approve the payment. Nothing was charged.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }
}

type PaymobTransaction = Record<string, unknown> & {
  order?: { id?: number };
  source_data?: { pan?: string; sub_type?: string; type?: string };
};

/** https://developers.paymob.com : Intention API, unified checkout and transaction callbacks. */
@Injectable()
export class PaymobPaymentProvider implements PaymentProvider {
  readonly name = 'PAYMOB' as const;
  private readonly base = 'https://accept.paymob.com';
  constructor(private readonly config: ConfigService) {}

  async createIntent(params: Parameters<PaymentProvider['createIntent']>[0]) {
    const [first, ...rest] = params.fullName.split(' ');
    const integrationKey =
      params.method === 'WALLET' ? 'PAYMOB_WALLET_INTEGRATION_ID' : 'PAYMOB_INTEGRATION_ID';
    const data = await this.post<{ id: string; client_secret: string }>('/v1/intention/', {
      amount: params.amountEgp * 100,
      currency: 'EGP',
      payment_methods: [Number(this.config.getOrThrow<string>(integrationKey))],
      special_reference: `${params.paymentId}:${params.attempt}`,
      billing_data: {
        first_name: first || 'Member',
        last_name: rest.join(' ') || 'Member',
        email: params.email,
        phone_number: params.phone || '+20000000000',
      },
      notification_url: this.config.get<string>('PAYMOB_WEBHOOK_URL') || undefined,
      redirection_url: this.config.get<string>('PAYMOB_REDIRECT_URL') || undefined,
    });
    const query = new URLSearchParams({
      publicKey: this.config.getOrThrow<string>('PAYMOB_PUBLIC_KEY'),
      clientSecret: data.client_secret,
    });
    return { providerRef: data.id, checkoutUrl: `${this.base}/unifiedcheckout/?${query}` };
  }

  /** providerRef holds the transaction id once the webhook has confirmed the payment. */
  async refund(params: { providerRef: string; amountEgp: number }) {
    const data = await this.post<{ id: number; success: boolean }>(
      '/api/acceptance/void_refund/refund',
      { transaction_id: params.providerRef, amount_cents: params.amountEgp * 100 },
    );
    if (!data.success) throw new Error('Paymob did not accept the refund');
    return { refundRef: String(data.id) };
  }

  /** SHA-512 over the documented fields in the documented order. */
  verifyHmac(transaction: PaymobTransaction, received: string): boolean {
    const secret = this.config.get<string>('PAYMOB_HMAC_SECRET', '');
    if (!secret || !received) return false;
    const t = transaction;
    const text = [
      t.amount_cents, t.created_at, t.currency, t.error_occured, t.has_parent_transaction,
      t.id, t.integration_id, t.is_3d_secure, t.is_auth, t.is_capture, t.is_refunded,
      t.is_standalone_payment, t.is_voided, t.order?.id, t.owner, t.pending,
      t.source_data?.pan, t.source_data?.sub_type, t.source_data?.type, t.success,
    ]
      .map((v) => String(v ?? ''))
      .join('');
    const expected = createHmac('sha512', secret).update(text).digest();
    const given = Buffer.from(received, 'hex');
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private async post<T>(path: string, body: object): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${this.config.getOrThrow<string>('PAYMOB_SECRET_KEY')}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Paymob answered ${res.status} on ${path}`);
    return (await res.json()) as T;
  }
}
