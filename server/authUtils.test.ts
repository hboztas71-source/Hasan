import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  generateOtpCode,
  hashOtpCode,
  isTrustedCookieMutationOrigin,
  isValidEmail,
  isValidUsername,
  maskPhoneE164,
  normalizePhoneE164,
  parseCookies,
  verifyOtpCode,
} from './authUtils';

test('normalizePhoneE164 handles Turkish and E.164 formats cleanly', () => {
  assert.equal(normalizePhoneE164('0532 123 45 67'), '+905321234567');
  assert.equal(normalizePhoneE164('532-123-45-67'), '+905321234567');
  assert.equal(normalizePhoneE164('905321234567'), '+905321234567');
  assert.equal(normalizePhoneE164('+90 (532) 123 45 67'), '+905321234567');
  assert.equal(normalizePhoneE164('00905321234567'), '+905321234567');
  assert.equal(normalizePhoneE164('12345'), null);
  assert.equal(normalizePhoneE164(''), null);
  assert.equal(normalizePhoneE164(null), null);
});

test('maskPhoneE164 hides middle digits', () => {
  const masked = maskPhoneE164('+905321234567');
  assert.ok(masked.startsWith('+9053'));
  assert.ok(masked.endsWith('4567'));
  assert.ok(masked.includes('***'));
  assert.equal(maskPhoneE164('+123'), '***');
});

test('OTP generation, hashing, and timing-safe verification', () => {
  const code = generateOtpCode();
  assert.match(code, /^\d{6}$/);
  const { hash, salt } = hashOtpCode(code);
  assert.equal(verifyOtpCode(code, hash, salt), true);
  assert.equal(verifyOtpCode(code === '000000' ? '111111' : '000000', hash, salt), false);
  assert.equal(verifyOtpCode('abc123', hash, salt), false);
  assert.equal(verifyOtpCode('12345', hash, salt), false);
});

test('cookie parsing and secure session cookie headers', () => {
  const header = buildSessionCookieHeader('tok.abc+123=');
  assert.ok(header.startsWith(`${SESSION_COOKIE_NAME}=`));
  assert.ok(header.includes('HttpOnly'));
  assert.ok(header.includes('Secure'));
  assert.ok(header.includes('SameSite=None'));
  assert.ok(header.includes('Partitioned'));

  const cleared = buildClearSessionCookieHeader();
  assert.ok(cleared.includes('Max-Age=0'));

  const localHttpCookie = buildSessionCookieHeader('tok.local', 3600, false);
  assert.ok(localHttpCookie.includes('HttpOnly'));
  assert.ok(localHttpCookie.includes('SameSite=Lax'));
  assert.equal(localHttpCookie.includes('Secure'), false);

  const localCleared = buildClearSessionCookieHeader(false);
  assert.ok(localCleared.includes('Max-Age=0'));
  assert.equal(localCleared.includes('Secure'), false);

  const parsed = parseCookies(`foo=bar; ${SESSION_COOKIE_NAME}=${encodeURIComponent('tok.abc+123=')}; empty=`);
  assert.equal(parsed.foo, 'bar');
  assert.equal(parsed[SESSION_COOKIE_NAME], 'tok.abc+123=');
  assert.equal(parsed.empty, '');
  assert.deepEqual(parseCookies(undefined), {});
});

test('isTrustedCookieMutationOrigin validates X-Requested-With and Origin host', () => {
  assert.equal(isTrustedCookieMutationOrigin({ xRequestedWith: 'XMLHttpRequest' }), true);
  assert.equal(
    isTrustedCookieMutationOrigin({
      origin: 'https://baronbet.example.com',
      host: 'baronbet.example.com',
    }),
    true
  );
  assert.equal(
    isTrustedCookieMutationOrigin({
      origin: 'https://baronbet.example.com',
      forwardedHost: 'baronbet.example.com, proxy.internal',
    }),
    true
  );
  assert.equal(
    isTrustedCookieMutationOrigin({
      origin: 'https://evil.example.com',
      host: 'baronbet.example.com',
    }),
    false
  );
  assert.equal(isTrustedCookieMutationOrigin({ host: 'baronbet.example.com' }), false);
});

test('username and email validators enforce safe formats', () => {
  assert.equal(isValidUsername('hasan_123'), true);
  assert.equal(isValidUsername('çağrı_şeker'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('bad name!'), false);

  assert.equal(isValidEmail('user@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('a@b'), false);
});
