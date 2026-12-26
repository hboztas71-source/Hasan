import test from 'node:test';
import assert from 'node:assert/strict';
import { getEmailStatus } from './emailProvider.ts';
import { EMAIL_OTP_MAX_ATTEMPTS, EMAIL_OTP_TTL_MS } from './securityEngine.ts';
import { generateOtpCode } from './authUtils.ts';

test('EMAIL_PROVIDER=brevo requires both BREVO_API_KEY and EMAIL_FROM', () => {
  const prevProvider = process.env.EMAIL_PROVIDER;
  const prevKey = process.env.BREVO_API_KEY;
  const prevFrom = process.env.EMAIL_FROM;
  const prevResend = process.env.RESEND_API_KEY;

  try {
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_PROVIDER = 'brevo';
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM;
    assert.equal(getEmailStatus().configured, false);
    assert.equal(getEmailStatus().provider, 'brevo');

    process.env.BREVO_API_KEY = 'xkeysib-test-placeholder-only';
    assert.equal(getEmailStatus().configured, false);

    process.env.EMAIL_FROM = 'BARONBET <noreply@example.com>';
    const ok = getEmailStatus();
    assert.equal(ok.configured, true);
    assert.equal(ok.provider, 'brevo');
    assert.equal(ok.fromConfigured, true);
  } finally {
    if (prevProvider === undefined) delete process.env.EMAIL_PROVIDER;
    else process.env.EMAIL_PROVIDER = prevProvider;
    if (prevKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevFrom;
    if (prevResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResend;
  }
});

test('email OTP policy enforces 6-digit code, 10-minute TTL, and 5 max attempts', () => {
  assert.equal(EMAIL_OTP_TTL_MS, 10 * 60 * 1000);
  assert.equal(EMAIL_OTP_MAX_ATTEMPTS, 5);
  for (let i = 0; i < 20; i++) {
    const code = generateOtpCode();
    assert.match(code, /^\d{6}$/);
  }
});
