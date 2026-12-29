export interface PaymentIntentResult {
  providerRef: string;
  checkoutUrl?: string;
}

export interface PaymentProvider {
  readonly name: 'MOCK' | 'PAYMOB';
  createIntent(params: {
    paymentId: string;
    attempt: number;
    amountEgp: number;
    method: 'CARD' | 'WALLET' | 'CLUB';
    email: string;
    fullName: string;
    phone?: string | null;
  }): Promise<PaymentIntentResult>;
  refund(params: { providerRef: string; amountEgp: number }): Promise<{ refundRef: string }>;
}
