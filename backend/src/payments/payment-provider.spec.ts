import { MockPaymentProvider } from './payment-provider';

const paymentRequest = {
  bookingId: 'booking-123',
  amountPaise: 25_000,
  idempotencyKey: 'payment-key-123',
};

describe('mock payment provider adapter', () => {
  test.each([
    ['SUCCESS', 'SUCCEEDED'],
    ['FAILURE', 'FAILED'],
    ['TIMEOUT', 'PENDING'],
  ] as const)('returns deterministic %s outcome', async (scenario, expected) => {
    const provider = new MockPaymentProvider(scenario);
    await expect(provider.initiatePayment(paymentRequest)).resolves.toMatchObject({status: expected});
  });

  test('returns the same result for a repeated idempotency key and rejects a changed request', async () => {
    const provider = new MockPaymentProvider('SUCCESS');
    const first = await provider.initiatePayment(paymentRequest);
    const replay = await provider.initiatePayment(paymentRequest);
    expect(replay).toEqual(first);
    await expect(provider.initiatePayment({...paymentRequest, amountPaise: 50_000})).rejects.toThrow('different payment request');
  });

  test('validates amount and idempotency key', async () => {
    const provider = new MockPaymentProvider();
    await expect(provider.initiatePayment({...paymentRequest, amountPaise: -1})).rejects.toThrow('Payment amount');
    await expect(provider.initiatePayment({...paymentRequest, idempotencyKey: 'short'})).rejects.toThrow('idempotency key');
  });

  test('verifies signed mock webhooks and rejects tampering', () => {
    const provider = new MockPaymentProvider('SUCCESS', 'test-secret');
    const payload = '{"event":"payment.succeeded"}';
    const signature = provider.signWebhookForTest(payload);
    expect(provider.verifyWebhook(payload, signature)).toBe(true);
    expect(provider.verifyWebhook(`${payload} `, signature)).toBe(false);
  });

// ADDITIONAL_PAYMENT_EDGE_CASE_TESTS

  test('rejects invalid numeric payment amounts', async () => {
    const provider = new MockPaymentProvider();

    for (const amountPaise of [1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(provider.initiatePayment({...paymentRequest, amountPaise}))
        .rejects.toThrow('Payment amount');
    }
  });

  test('rejects missing booking ID and empty idempotency key', async () => {
    const provider = new MockPaymentProvider();

    await expect(provider.initiatePayment({...paymentRequest, bookingId: ''}))
      .rejects.toThrow('Booking ID');

    await expect(provider.initiatePayment({...paymentRequest, idempotencyKey: ''}))
      .rejects.toThrow('idempotency key');
  });

  test('rejects reuse of an idempotency key for a different booking', async () => {
    const provider = new MockPaymentProvider();
    await provider.initiatePayment(paymentRequest);

    await expect(provider.initiatePayment({...paymentRequest, bookingId: 'booking-456'}))
      .rejects.toThrow('different payment request');
  });

  test('rejects malformed and wrong-length webhook signatures', () => {
    const provider = new MockPaymentProvider('SUCCESS', 'test-secret');
    const payload = '{"event":"payment.succeeded"}';

    expect(provider.verifyWebhook(payload, '00')).toBe(false);
    expect(provider.verifyWebhook(payload, 'not-a-hex-signature')).toBe(false);
  });
});
