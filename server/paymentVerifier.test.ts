import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateOrderTransition,
  signPaymentWebhookPayload,
  validateDepositAmount,
  validateHostedCheckoutUrl,
  verifyPaymentWebhookSignature,
} from './paymentVerifier';

test('validateDepositAmount rejects invalid, non-integer, zero, negative, and out-of-range amounts', () => {
  assert.equal(validateDepositAmount(0).ok, false);
  assert.equal(validateDepositAmount(-100).ok, false);
  assert.equal(validateDepositAmount(5).ok, false);
  assert.equal(validateDepositAmount(100.5).ok, false);
  assert.equal(validateDepositAmount(999999).ok, false);
  assert.equal(validateDepositAmount('abc').ok, false);
  const valid = validateDepositAmount(250);
  assert.deepEqual(valid, { ok: true, amount: 250 });
});

test('verifyPaymentWebhookSignature accepts valid HMAC-SHA256 signature within skew window', () => {
  const secret = 'test_webhook_secret_key_1234567890';
  const nowMs = 1_700_000_000_000;
  const ts = String(Math.floor(nowMs / 1000));
  const rawBody = JSON.stringify({ orderId: 'dep_1', status: 'paid', amount: 250, currency: 'TRY', gatewayRef: 'IYZ-9991' });
  const sig = signPaymentWebhookPayload(secret, ts, rawBody);

  const res = verifyPaymentWebhookSignature({
    secret,
    timestampHeader: ts,
    signatureHeader: `sha256=${sig}`,
    rawBody,
    nowMs,
  });
  assert.equal(res.ok, true);
});

test('verifyPaymentWebhookSignature rejects tampered body, wrong secret, missing signature, and expired timestamp', () => {
  const secret = 'test_webhook_secret_key_1234567890';
  const nowMs = 1_700_000_000_000;
  const ts = String(Math.floor(nowMs / 1000));
  const rawBody = JSON.stringify({ orderId: 'dep_1', status: 'paid', amount: 250 });
  const sig = signPaymentWebhookPayload(secret, ts, rawBody);

  // Tampered amount
  assert.equal(
    verifyPaymentWebhookSignature({
      secret,
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody: JSON.stringify({ orderId: 'dep_1', status: 'paid', amount: 25000 }),
      nowMs,
    }).ok,
    false
  );

  // Wrong secret
  assert.equal(
    verifyPaymentWebhookSignature({
      secret: 'different_secret_key_0987654321',
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody,
      nowMs,
    }).ok,
    false
  );

  // Missing signature
  assert.equal(
    verifyPaymentWebhookSignature({
      secret,
      timestampHeader: ts,
      signatureHeader: undefined,
      rawBody,
      nowMs,
    }).ok,
    false
  );

  // Replay (too old)
  const oldTs = String(Math.floor(nowMs / 1000) - 600);
  const oldSig = signPaymentWebhookPayload(secret, oldTs, rawBody);
  assert.equal(
    verifyPaymentWebhookSignature({
      secret,
      timestampHeader: oldTs,
      signatureHeader: oldSig,
      rawBody,
      nowMs,
    }).ok,
    false
  );
});

test('validateHostedCheckoutUrl only permits https URLs and attaches order parameters', () => {
  const order = { id: 'dep_1', orderCode: 'ORD-ABCD1234', amount: 500, currency: 'TRY' as const };
  assert.equal(validateHostedCheckoutUrl(undefined, order), null);
  assert.equal(validateHostedCheckoutUrl('javascript:alert(1)', order), null);
  assert.equal(validateHostedCheckoutUrl('http://insecure.example/pay', order), null);

  const valid = validateHostedCheckoutUrl('https://checkout.example.com/3d', order);
  assert.ok(valid);
  const parsed = new URL(valid);
  assert.equal(parsed.protocol, 'https:');
  assert.equal(parsed.searchParams.get('orderCode'), 'ORD-ABCD1234');
  assert.equal(parsed.searchParams.get('amount'), '500');
  assert.equal(parsed.searchParams.get('currency'), 'TRY');
});

test('evaluateOrderTransition NEVER credits balance when payment fails, cancels, expires, or comes from user', () => {
  const pending = {
    id: 'dep_1',
    amount: 500,
    currency: 'TRY' as const,
    status: 'pending_payment' as const,
  };

  // User trying to self-approve paid MUST be rejected
  const selfPay = evaluateOrderTransition(pending, {
    status: 'paid',
    amount: 500,
    currency: 'TRY',
    gatewayRef: 'FAKE-1234',
    verifiedBy: 'user',
  });
  assert.equal(selfPay.ok, false);
  if (!selfPay.ok) assert.equal(selfPay.statusCode, 403);

  // Failed payment -> 0 credit
  const failed = evaluateOrderTransition(pending, {
    status: 'failed',
    failureReason: '3D Secure reddedildi',
    verifiedBy: 'webhook',
  });
  assert.equal(failed.ok, true);
  if (failed.ok) {
    assert.equal(failed.shouldCredit, false);
    assert.equal(failed.creditAmount, 0);
    assert.equal(failed.nextStatus, 'failed');
  }

  // Cancelled -> 0 credit
  const cancelled = evaluateOrderTransition(pending, {
    status: 'cancelled',
    verifiedBy: 'user',
  });
  assert.equal(cancelled.ok, true);
  if (cancelled.ok) {
    assert.equal(cancelled.shouldCredit, false);
    assert.equal(cancelled.creditAmount, 0);
    assert.equal(cancelled.nextStatus, 'cancelled');
  }

  // Expired -> 0 credit
  const expired = evaluateOrderTransition(pending, {
    status: 'expired',
    verifiedBy: 'webhook',
  });
  assert.equal(expired.ok, true);
  if (expired.ok) {
    assert.equal(expired.shouldCredit, false);
    assert.equal(expired.creditAmount, 0);
    assert.equal(expired.nextStatus, 'expired');
  }
});

test('evaluateOrderTransition enforces exact amount, TRY currency, gatewayRef, and idempotency on paid', () => {
  const pending = {
    id: 'dep_2',
    amount: 300,
    currency: 'TRY' as const,
    status: 'pending_payment' as const,
  };

  // Amount mismatch rejected
  const wrongAmt = evaluateOrderTransition(pending, {
    status: 'paid',
    amount: 50,
    currency: 'TRY',
    gatewayRef: 'POS-9901',
    verifiedBy: 'webhook',
  });
  assert.equal(wrongAmt.ok, false);

  // Currency mismatch rejected
  const wrongCur = evaluateOrderTransition(pending, {
    status: 'paid',
    amount: 300,
    currency: 'USD',
    gatewayRef: 'POS-9901',
    verifiedBy: 'webhook',
  });
  assert.equal(wrongCur.ok, false);

  // Missing gateway/receipt reference rejected
  const noRef = evaluateOrderTransition(pending, {
    status: 'paid',
    amount: 300,
    currency: 'TRY',
    gatewayRef: ' ',
    verifiedBy: 'admin',
  });
  assert.equal(noRef.ok, false);

  // Valid verified payment credits exact amount once
  const paid = evaluateOrderTransition(pending, {
    status: 'paid',
    amount: 300,
    currency: 'TRY',
    gatewayRef: 'IYZ-2026-0001',
    verifiedBy: 'webhook',
  });
  assert.equal(paid.ok, true);
  if (paid.ok) {
    assert.equal(paid.shouldCredit, true);
    assert.equal(paid.creditAmount, 300);
    assert.equal(paid.duplicate, false);
    assert.equal(paid.nextStatus, 'paid');
  }

  // Duplicate webhook retry for already paid order MUST NOT credit again
  const retry = evaluateOrderTransition(
    { ...pending, status: 'paid', gatewayRef: 'IYZ-2026-0001' },
    {
      status: 'paid',
      amount: 300,
      currency: 'TRY',
      gatewayRef: 'IYZ-2026-0001',
      verifiedBy: 'webhook',
    }
  );
  assert.equal(retry.ok, true);
  if (retry.ok) {
    assert.equal(retry.duplicate, true);
    assert.equal(retry.shouldCredit, false);
    assert.equal(retry.creditAmount, 0);
  }

  // Already failed order cannot later be credited without a new order
  const failedToPaid = evaluateOrderTransition(
    { ...pending, status: 'failed' },
    {
      status: 'paid',
      amount: 300,
      currency: 'TRY',
      gatewayRef: 'IYZ-2026-0002',
      verifiedBy: 'webhook',
    }
  );
  assert.equal(failedToPaid.ok, false);
  if (!failedToPaid.ok) assert.equal(failedToPaid.statusCode, 409);
});
