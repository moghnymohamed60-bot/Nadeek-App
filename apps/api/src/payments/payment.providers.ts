import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'crypto';
import { ErrorCodes } from '@sportex/shared';
import { AppException } from '../common/exceptions/app.exception';
import { PaymentProvider } from './payment-provider.interface';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'MOCK' as const;

  async createIntent(params: {
    paymentId: string;
    amountEgp: number;
  }) {
    return {
      providerRef: `mock_${params.paymentId}_${randomUUID().slice(0, 8)}`,
    };
  }

  async refund(params: { providerRef: string; amountEgp: number }) {
    return { refundRef: `mock_ref_${params.providerRef.slice(0, 12)}` };
  }

  validateCard(cardNumber?: string, simulateFailure?: boolean) {
    if (cardNumber) {
      const digits = cardNumber.replace(/\s+/g, '');
      if (!/^\d{16}$/.test(digits) || digits.startsWith('0000')) {
        throw new AppException(
          ErrorCodes.CARD_INVALID,
          'Card details are invalid. Please check your card number.',
          HttpStatus.BAD_REQUEST,
        );
      }
      if (digits.endsWith('0002') || simulateFailure) {
        throw new AppException(
          ErrorCodes.PAYMENT_FAILED,
          'Payment was declined by your bank. Please try another card.',
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
    } else if (simulateFailure) {
      throw new AppException(
        ErrorCodes.PAYMENT_FAILED,
        'Payment failed. Please try again.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
  }
}

@Injectable()
export class PaymobPaymentProvider implements PaymentProvider {
  readonly name = 'PAYMOB' as const;

  constructor(private readonly configService: ConfigService) {}

  async createIntent(params: {
    paymentId: string;
    amountEgp: number;
    email: string;
    fullName: string;
  }) {
    const apiKey = this.configService.get<string>('PAYMOB_API_KEY');
    if (!apiKey) {
      return { providerRef: `paymob_sandbox_${params.paymentId}` };
    }
    const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey }),
    });
    const authData = (await authRes.json()) as { token: string };
    const orderRes = await fetch(
      'https://accept.paymob.com/api/ecommerce/orders',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authData.token,
          delivery_needed: false,
          amount_cents: params.amountEgp * 100,
          currency: 'EGP',
          merchant_order_id: params.paymentId,
          items: [],
        }),
      },
    );
    const orderData = (await orderRes.json()) as { id: number };
    return { providerRef: String(orderData.id) };
  }

  async refund(params: { providerRef: string; amountEgp: number }) {
    return { refundRef: `paymob_ref_${params.providerRef}` };
  }

  verifyHmac(payload: Record<string, unknown>, receivedHmac: string): boolean {
    const secret = this.configService.get<string>('PAYMOB_HMAC_SECRET', '');
    if (!secret) return false;
    const computed = createHmac('sha512', secret)
      .update(JSON.stringify(payload))
      .digest('hex');
    return computed === receivedHmac;
  }
}
