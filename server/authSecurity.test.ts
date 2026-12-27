import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGIN_LOCKOUT_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  TEMP_PASSWORD_TTL_MS,
  canEvaluateTempPassword,
  isLoginLocked,
  registerFailedLoginAttempt,
} from './authSecurity.ts';
import {
  generateTemporaryPassword,
  normalizePhoneE164,
  validatePasswordStrength,
} from './authUtils.ts';

test('generateTemporaryPassword produces strong, non-ambiguous passwords of requested length', () => {
  const pw1 = generateTemporaryPassword(10);
  const pw2 = generateTemporaryPassword(10);
  assert.equal(pw1.length, 10);
  assert.equal(pw2.length, 10);
  assert.notEqual(pw1, pw2);
  assert.equal(validatePasswordStrength(pw1).ok, true);
  assert.equal(/[0O1Il]/.test(pw1), false);
});

test('validatePasswordStrength enforces minimum length cleanly', () => {
  assert.equal(validatePasswordStrength('12345').ok, false);
  assert.equal(validatePasswordStrength('123456').ok, true);
  assert.equal(validatePasswordStrength('GucluSifre9').ok, true);
});

test('registerFailedLoginAttempt locks account after 5 failures for 10 minutes and resets after expiry', () => {
  const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
  let state: { failedLoginAttempts?: number; lockedUntil?: string | null } = {};

  for (let i = 1; i < MAX_FAILED_LOGIN_ATTEMPTS; i++) {
    const res = registerFailedLoginAttempt(state, t0);
    assert.equal(res.failedLoginAttempts, i);
    assert.equal(res.lockedNow, false);
    assert.equal(res.lockedUntil, null);
    state = res;
  }

  const locked = registerFailedLoginAttempt(state, t0);
  assert.equal(locked.failedLoginAttempts, MAX_FAILED_LOGIN_ATTEMPTS);
  assert.equal(locked.lockedNow, true);
  assert.ok(locked.lockedUntil);
  assert.equal(new Date(locked.lockedUntil).getTime() - t0, LOGIN_LOCKOUT_MS);

  const checkDuring = isLoginLocked(locked, t0 + 60_000);
  assert.equal(checkDuring.locked, true);
  assert.ok(checkDuring.remainingSec > 0);

  const checkAfter = isLoginLocked(locked, t0 + LOGIN_LOCKOUT_MS + 1);
  assert.equal(checkAfter.locked, false);

  const afterExpiryAttempt = registerFailedLoginAttempt(locked, t0 + LOGIN_LOCKOUT_MS + 1);
  assert.equal(afterExpiryAttempt.failedLoginAttempts, 1);
  assert.equal(afterExpiryAttempt.lockedNow, false);
});

test('canEvaluateTempPassword enforces missing, used, and expired checks', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  assert.deepEqual(canEvaluateTempPassword({}, now), { usable: false, reason: 'missing' });

  const validExp = new Date(now + TEMP_PASSWORD_TTL_MS).toISOString();
  assert.deepEqual(
    canEvaluateTempPassword(
      { tempPasswordHash: 'h', tempPasswordSalt: 's', tempPasswordExpiresAt: validExp, tempPasswordUsed: false },
      now
    ),
    { usable: true }
  );

  assert.deepEqual(
    canEvaluateTempPassword(
      { tempPasswordHash: 'h', tempPasswordSalt: 's', tempPasswordExpiresAt: validExp, tempPasswordUsed: true },
      now
    ),
    { usable: false, reason: 'used' }
  );

  assert.deepEqual(
    canEvaluateTempPassword(
      {
        tempPasswordHash: 'h',
        tempPasswordSalt: 's',
        tempPasswordExpiresAt: new Date(now - 1000).toISOString(),
        tempPasswordUsed: false,
      },
      now
    ),
    { usable: false, reason: 'expired' }
  );
});

test('normalizePhoneE164 normalizes Turkish phone formats and rejects invalid values', () => {
  assert.equal(normalizePhoneE164('0555 123 45 67'), '+905551234567');
  assert.equal(normalizePhoneE164('+90 555 123 45 67'), '+905551234567');
  assert.equal(normalizePhoneE164('abc'), null);
});
