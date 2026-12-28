import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONE_TIME_WELCOME_CHIPS,
  deriveSafeUsername,
  getGoogleAuthStatus,
  isSafeSellerRoleToggle,
  shouldGrantOneTimeWelcomeBonus,
  validateGoogleTokenPayload,
} from './googleAuth.ts';

test('getGoogleAuthStatus reports configured=false honestly when GOOGLE_CLIENT_ID is unset', () => {
  const prev = process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_ID;
  try {
    assert.deepEqual(getGoogleAuthStatus(), { configured: false, clientId: null });
    process.env.GOOGLE_CLIENT_ID = 'test-client-123.apps.googleusercontent.com';
    assert.deepEqual(getGoogleAuthStatus(), {
      configured: true,
      clientId: 'test-client-123.apps.googleusercontent.com',
    });
  } finally {
    if (prev === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prev;
  }
});

test('validateGoogleTokenPayload accepts valid token and rejects wrong aud, iss, exp, or unverified email', () => {
  const nowMs = Date.UTC(2026, 11, 28, 12, 0, 0);
  const futureExp = Math.floor(nowMs / 1000) + 3600;
  const clientId = 'my-app.apps.googleusercontent.com';
  const validPayload = {
    aud: clientId,
    iss: 'https://accounts.google.com',
    exp: futureExp,
    sub: '12345678901234567890',
    email: 'Oyuncu@Gmail.com',
    email_verified: 'true',
    name: 'Deneme Oyuncu',
    picture: 'https://lh3.googleusercontent.com/avatar.png',
  };

  const ok = validateGoogleTokenPayload(validPayload, clientId, nowMs);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.identity.emailLower, 'oyuncu@gmail.com');
    assert.equal(ok.identity.picture, 'https://lh3.googleusercontent.com/avatar.png');
  }

  assert.equal(
    validateGoogleTokenPayload({ ...validPayload, aud: 'evil-client.apps.googleusercontent.com' }, clientId, nowMs).ok,
    false
  );
  assert.equal(
    validateGoogleTokenPayload({ ...validPayload, iss: 'https://evil.example' }, clientId, nowMs).ok,
    false
  );
  assert.equal(
    validateGoogleTokenPayload({ ...validPayload, exp: Math.floor(nowMs / 1000) - 5 }, clientId, nowMs).ok,
    false
  );
  assert.equal(
    validateGoogleTokenPayload({ ...validPayload, email_verified: 'false' }, clientId, nowMs).ok,
    false
  );
});

test('deriveSafeUsername sanitizes Turkish characters and resolves collisions', () => {
  const existing = new Set(['cagrioyuncu', 'cagrioyuncu1']);
  assert.equal(deriveSafeUsername('Çağrı Oyuncu!', 'a@b.com', existing), 'CagriOyuncu2');
  assert.equal(deriveSafeUsername('a', 'hi@example.com', new Set()), 'Oyuncua');
});

test('shouldGrantOneTimeWelcomeBonus prevents duplicate 50-chip bonuses', () => {
  assert.equal(ONE_TIME_WELCOME_CHIPS, 50);
  assert.equal(shouldGrantOneTimeWelcomeBonus({ id: 'u1', welcomeBonusGranted: false }, []), true);
  assert.equal(shouldGrantOneTimeWelcomeBonus({ id: 'u1', welcomeBonusGranted: true }, []), false);
  assert.equal(
    shouldGrantOneTimeWelcomeBonus({ id: 'u1', welcomeBonusGranted: false }, [{ userId: 'u1', type: 'welcome' }]),
    false
  );
  assert.equal(
    shouldGrantOneTimeWelcomeBonus({ id: 'u2', welcomeBonusGranted: false }, [{ userId: 'u1', type: 'welcome' }]),
    true
  );
});

test('isSafeSellerRoleToggle blocks self-edit, admin demotion, and admin promotion', () => {
  assert.equal(isSafeSellerRoleToggle('adm1', 'u1', 'user', 'seller').ok, true);
  assert.equal(isSafeSellerRoleToggle('adm1', 's1', 'seller', 'user').ok, true);
  assert.equal(isSafeSellerRoleToggle('adm1', 'adm1', 'admin', 'user').ok, false);
  assert.equal(isSafeSellerRoleToggle('adm1', 'adm2', 'admin', 'seller').ok, false);
  assert.equal(isSafeSellerRoleToggle('adm1', 'u1', 'user', 'admin').ok, false);
});
