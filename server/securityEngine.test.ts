import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkWelcomeBonusEligibility,
  evaluateSignupRisk,
  generateSixDigitCode,
  hashOtpCode,
  hashSignal,
  isSessionInvalidatedByPasswordReset,
  verifyOtpCodeHash,
} from './securityEngine.ts';
import { getEmailStatus } from './emailProvider.ts';

test('hashSignal produces deterministic privacy-safe hashes', () => {
  const h1 = hashSignal('192.168.1.10', 'secret-salt');
  const h2 = hashSignal('192.168.1.10', 'secret-salt');
  const h3 = hashSignal('192.168.1.11', 'secret-salt');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1?.length, 32);
  assert.equal(hashSignal('', 'secret-salt'), null);
});

test('OTP code generation, hashing, and verification', () => {
  const code = generateSixDigitCode();
  assert.match(code, /^\d{6}$/);
  const { hash, salt } = hashOtpCode(code);
  assert.equal(verifyOtpCodeHash(code, hash, salt), true);
  assert.equal(verifyOtpCodeHash('000000' === code ? '111111' : '000000', hash, salt), false);
});

test('evaluateSignupRisk NEVER penalizes shared Wi-Fi / IP alone', () => {
  const nowMs = Date.now();
  const sharedIpHash = hashSignal('203.0.113.5', 's');
  const existingUsers = [
    { id: 'u1', signupIpHash: sharedIpHash, deviceIdHash: 'dev_a', createdAt: new Date(nowMs - 60_000).toISOString(), welcomeBonusGranted: true },
    { id: 'u2', signupIpHash: sharedIpHash, deviceIdHash: 'dev_b', createdAt: new Date(nowMs - 120_000).toISOString(), welcomeBonusGranted: true },
  ];
  const res = evaluateSignupRisk({
    deviceIdHash: 'dev_c',
    ipHash: sharedIpHash,
    emailLower: 'aile@example.com',
    nowMs,
    existingUsers,
  });
  assert.equal(res.score, 0);
  assert.equal(res.level, 'low');
  assert.equal(res.requiresTemporaryReview, false);
  assert.ok(res.signals.some((s) => s.signalType === 'shared_ip_info' && s.scoreDelta === 0));
});

test('evaluateSignupRisk flags rapid same-device burst for temporary review only', () => {
  const nowMs = Date.now();
  const existingUsers = [
    { id: 'u1', deviceIdHash: 'dev_same', createdAt: new Date(nowMs - 60_000).toISOString(), welcomeBonusGranted: true },
    { id: 'u2', deviceIdHash: 'dev_same', createdAt: new Date(nowMs - 120_000).toISOString(), welcomeBonusGranted: true },
  ];
  const res = evaluateSignupRisk({
    deviceIdHash: 'dev_same',
    ipHash: null,
    emailLower: 'multi@example.com',
    nowMs,
    existingUsers,
  });
  assert.equal(res.level, 'high');
  assert.equal(res.requiresTemporaryReview, true);
  assert.ok(res.score >= 60);
});

test('checkWelcomeBonusEligibility blocks unverified, inactive, duplicate user/email/verified phone', () => {
  const grants = [
    {
      userId: 'u_existing',
      verifiedEmailLower: 'used@example.com',
      verifiedPhoneE164: '+905551234567',
    },
  ];
  // Unverified email
  assert.equal(
    checkWelcomeBonusEligibility({
      userId: 'u_new',
      emailLower: 'new@example.com',
      emailVerified: false,
      phoneE164: null,
      phoneVerified: false,
      status: 'active',
      userAlreadyGranted: false,
      existingGrants: grants,
    }).code,
    'EMAIL_NOT_VERIFIED'
  );
  // Inactive / under_review
  assert.equal(
    checkWelcomeBonusEligibility({
      userId: 'u_new',
      emailLower: 'new@example.com',
      emailVerified: true,
      phoneE164: null,
      phoneVerified: false,
      status: 'under_review',
      userAlreadyGranted: false,
      existingGrants: grants,
    }).code,
    'ACCOUNT_NOT_ACTIVE'
  );
  // Duplicate email
  assert.equal(
    checkWelcomeBonusEligibility({
      userId: 'u_new',
      emailLower: 'USED@example.com',
      emailVerified: true,
      phoneE164: null,
      phoneVerified: false,
      status: 'active',
      userAlreadyGranted: false,
      existingGrants: grants,
    }).code,
    'ALREADY_GRANTED_EMAIL'
  );
  // Duplicate verified phone
  assert.equal(
    checkWelcomeBonusEligibility({
      userId: 'u_new',
      emailLower: 'other@example.com',
      emailVerified: true,
      phoneE164: '+905551234567',
      phoneVerified: true,
      status: 'active',
      userAlreadyGranted: false,
      existingGrants: grants,
    }).code,
    'ALREADY_GRANTED_PHONE'
  );
  // Fresh eligible member
  assert.equal(
    checkWelcomeBonusEligibility({
      userId: 'u_fresh',
      emailLower: 'fresh@example.com',
      emailVerified: true,
      phoneE164: '+905559998877',
      phoneVerified: false,
      status: 'active',
      userAlreadyGranted: false,
      existingGrants: grants,
    }).eligible,
    true
  );
});

test('isSessionInvalidatedByPasswordReset invalidates tokens issued before reset', () => {
  const resetAt = '2026-12-25T12:00:00.000Z';
  const before = new Date('2026-12-25T11:59:59.000Z').getTime();
  const after = new Date('2026-12-25T12:00:01.000Z').getTime();
  assert.equal(isSessionInvalidatedByPasswordReset(before, resetAt), true);
  assert.equal(isSessionInvalidatedByPasswordReset(after, resetAt), false);
  assert.equal(isSessionInvalidatedByPasswordReset(before, null), false);
});

test('getEmailStatus reports honestly when unconfigured', () => {
  const savedProvider = process.env.EMAIL_PROVIDER;
  const savedResend = process.env.RESEND_API_KEY;
  const savedBrevo = process.env.BREVO_API_KEY;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.RESEND_API_KEY;
  delete process.env.BREVO_API_KEY;
  const status = getEmailStatus();
  assert.equal(status.configured, false);
  assert.ok(status.missingMessage && status.missingMessage.length > 10);
  if (savedProvider !== undefined) process.env.EMAIL_PROVIDER = savedProvider;
  if (savedResend !== undefined) process.env.RESEND_API_KEY = savedResend;
  if (savedBrevo !== undefined) process.env.BREVO_API_KEY = savedBrevo;
});

test('concurrent welcome bonus claims grant EXACTLY ONCE via withDbWrite queue', async () => {
  const tmpFile = path.join(os.tmpdir(), `baronbet-race-${Date.now()}.json`);
  process.env.BARONBET_DB_FILE = tmpFile;
  const { withDbWrite, hashPassword } = (await import(`./store.ts?race=${Date.now()}`)) as typeof import('./store.ts');
  const { hash, salt } = hashPassword('test1234');
  await withDbWrite((db: import('./store.ts').DatabaseSchema) => {
    db.users.push({
      id: 'usr_race',
      username: 'RaceUser',
      usernameLower: 'raceuser',
      email: 'race@example.com',
      emailLower: 'race@example.com',
      emailVerified: true,
      passwordHash: hash,
      passwordSalt: salt,
      avatarUrl: 'preset:crown-gold',
      role: 'user',
      status: 'active',
      chips: 0,
      favorites: [],
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      lastDailyBonusAt: null,
      totalSpins: 0,
      totalWon: 0,
      totalWagered: 0,
      biggestWin: 0,
      welcomeBonusGranted: false,
    });
  });

  const attemptClaim = () =>
    withDbWrite((db: import('./store.ts').DatabaseSchema) => {
      const user = db.users.find((u: import('./store.ts').StoredUser) => u.id === 'usr_race')!;
      const check = checkWelcomeBonusEligibility({
        userId: user.id,
        emailLower: user.emailLower,
        emailVerified: Boolean(user.emailVerified),
        phoneE164: null,
        phoneVerified: false,
        status: user.status,
        userAlreadyGranted: Boolean(user.welcomeBonusGranted),
        existingGrants: db.welcomeBonusGrants,
      });
      if (!check.eligible) return false;
      db.welcomeBonusGrants.push({
        id: `wbg_${Math.random()}`,
        userId: user.id,
        verifiedEmailLower: user.emailLower,
        amount: 50,
        txId: `wb_${Math.random()}`,
        grantedAt: new Date().toISOString(),
      });
      user.chips += 50;
      user.welcomeBonusGranted = true;
      return true;
    });

  const outcomes = await Promise.all([
    attemptClaim(),
    attemptClaim(),
    attemptClaim(),
    attemptClaim(),
    attemptClaim(),
  ]);
  const wins = outcomes.filter(Boolean).length;
  assert.equal(wins, 1);
  try {
    fs.unlinkSync(tmpFile);
    fs.unlinkSync(`${tmpFile}.bak`);
  } catch {
    // ignore cleanup
  }
});
