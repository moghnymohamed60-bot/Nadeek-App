export interface PaymentIntentResult {
  providerRef: string;
  checkoutUrl?: string;
}

export interface PaymentProvider {
  readonly name: 'MOCK' | 'PAYMOB';
  createIntent(params: {
    paymentId: string;
    amountEgp: number;
    email: string;
    fullName: string;
  }): Promise<PaymentIntentResult>;
  refund(params: {
    providerRef: string;
    amountEgp: number;
  }): Promise<{ refundRef: string }>;
}
