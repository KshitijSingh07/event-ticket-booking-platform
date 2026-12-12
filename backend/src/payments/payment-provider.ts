import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentScenario = 'SUCCESS' | 'FAILURE' | 'TIMEOUT';
export type PaymentResult = {
  status: 'SUCCEEDED' | 'FAILED' | 'PENDING';
  providerReference: string;
  idempotencyKey: string;
};
export type PaymentRequest = {
  bookingId: string;
  amountPaise: number;
  idempotencyKey: string;
};

/** Provider boundary: the booking domain depends on this interface, not a vendor SDK. */
export interface PaymentProvider {
  initiatePayment(request: PaymentRequest): Promise<PaymentResult>;
  verifyWebhook(rawPayload: string, signature: string): boolean;
}

/** Deterministic local-only gateway. It does not charge money or persist state. */
export class MockPaymentProvider implements PaymentProvider {
  private readonly results = new Map<string, { request: PaymentRequest; result: PaymentResult }>();

  constructor(
    private readonly scenario: PaymentScenario = 'SUCCESS',
    private readonly webhookSecret = 'local-mock-webhook-secret',
  ) {}

  async initiatePayment(request: PaymentRequest): Promise<PaymentResult> {
    if (!request.bookingId || !request.idempotencyKey || request.idempotencyKey.length < 8) {
      throw new Error('Booking ID and an idempotency key of at least 8 characters are required');
    }
    if (!Number.isSafeInteger(request.amountPaise) || request.amountPaise < 0) {
      throw new Error('Payment amount must be a non-negative safe integer in paise');
    }

    const existing = this.results.get(request.idempotencyKey);
    if (existing) {
      if (existing.request.bookingId !== request.bookingId || existing.request.amountPaise !== request.amountPaise) {
        throw new Error('Idempotency key was reused for a different payment request');
      }
      return existing.result;
    }

    const status = this.scenario === 'SUCCESS'
      ? 'SUCCEEDED'
      : this.scenario === 'FAILURE'
        ? 'FAILED'
        : 'PENDING';
    const result: PaymentResult = {
      status,
      providerReference: `mock_${request.idempotencyKey}`,
      idempotencyKey: request.idempotencyKey,
    };
    this.results.set(request.idempotencyKey, {request: {...request}, result});
    return result;
  }

  verifyWebhook(rawPayload: string, signature: string): boolean {
    const expected = createHmac('sha256', this.webhookSecret).update(rawPayload).digest();
    let supplied: Buffer;
    try {
      supplied = Buffer.from(signature, 'hex');
    } catch {
      return false;
    }
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  }

  /** Exposed for local tests and mock webhook generation only. */
  signWebhookForTest(rawPayload: string): string {
    return createHmac('sha256', this.webhookSecret).update(rawPayload).digest('hex');
  }
}
