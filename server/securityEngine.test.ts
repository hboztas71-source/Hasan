import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkRegistrationConflicts,
  checkWelcomeBonusEligibility,
  evaluateSignupRisk,
  generateSixDigitCode,
  hashOtpCode,
  hashSignal,
  isSessionInvalidatedByPasswordReset,
  normalizeTelegramSupportUrl,
  shouldBlockEphemeralWrite,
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

test('normalizeTelegramSupportUrl accepts valid handles/t.me links and rejects unsafe URLs', () => {
  assert.deepEqual(normalizeTelegramSupportUrl('@baronbet_destek'), {
    valid: true,
    handle: '@baronbet_destek',
    url: 'https://t.me/baronbet_destek',
  });
  assert.deepEqual(normalizeTelegramSupportUrl('https://t.me/BaronBetSupport'), {
    valid: true,
    handle: '@BaronBetSupport',
    url: 'https://t.me/BaronBetSupport',
  });
  assert.deepEqual(normalizeTelegramSupportUrl('   '), {
    valid: true,
    handle: null,
    url: null,
  });
  assert.equal(normalizeTelegramSupportUrl('javascript:alert(1)').valid, false);
  assert.equal(normalizeTelegramSupportUrl('http://t.me/baronbet').valid, false);
  assert.equal(normalizeTelegramSupportUrl('https://evil.com/baronbet').valid, false);
  assert.equal(normalizeTelegramSupportUrl('https://t.me/baronbet?start=1').valid, false);
  assert.equal(normalizeTelegramSupportUrl('@ab').valid, false);
});

test('checkRegistrationConflicts blocks duplicate email/phone and protects admin accounts', () => {
  const existing = [
    {
      id: 'adm_1',
      usernameLower: 'baronadmin',
      emailLower: 'admin@baronbet.local',
      phoneE164: '+905550001122',
      role: 'admin' as const,
    },
    {
      id: 'usr_1',
      usernameLower: 'oyuncu1',
      emailLower: 'oyuncu1@example.com',
      phoneE164: '+905551112233',
      role: 'user' as const,
    },
  ];
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'baronadmin', emailLower: 'x@y.com' }).code,
    'PROTECTED_ADMIN'
  );
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'yeni', emailLower: 'ADMIN@baronbet.local' }).code,
    'PROTECTED_ADMIN'
  );
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'yeni', emailLower: 'yeni@x.com', phoneE164: '+905550001122' }).code,
    'PROTECTED_ADMIN'
  );
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'yeni', emailLower: 'oyuncu1@example.com' }).code,
    'DUPLICATE_EMAIL'
  );
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'yeni', emailLower: 'farkli@example.com', phoneE164: '+905551112233' }).code,
    'DUPLICATE_PHONE'
  );
  assert.equal(
    checkRegistrationConflicts(existing, { usernameLower: 'yeni2', emailLower: 'yeni2@example.com', phoneE164: '+905559990000' }).ok,
    true
  );
});

test('shouldBlockEphemeralWrite refuses writes on Vercel or Production without connected Postgres', () => {
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: true, dbConfigured: false, dbConnected: false }).blocked,
    true
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: true, dbConfigured: true, dbConnected: false }).blocked,
    true
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: true, dbConfigured: true, dbConnected: true }).blocked,
    false
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: false, isProduction: true, dbConfigured: false, dbConnected: false }).blocked,
    true
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: false, isProduction: true, dbConfigured: true, dbConnected: false }).blocked,
    true
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: false, isProduction: true, dbConfigured: true, dbConnected: true }).blocked,
    false
  );
  assert.equal(
    shouldBlockEphemeralWrite({ isVercel: false, isProduction: false, dbConfigured: false, dbConnected: false }).blocked,
    false
  );
});

test('resolvePostgresUrl supports aliases, trims whitespace, and strips matching quotes', async () => {
  const { resolvePostgresUrl, getPostgresEnvInfo, sanitizeDbError } = await import('./postgres.ts');
  assert.deepEqual(resolvePostgresUrl({}), { url: '', source: null });
  assert.deepEqual(
    resolvePostgresUrl({
      POSTGRES_URL: '  "postgresql://user:pass@db.example.com:5432/postgres"  ',
    }),
    { url: 'postgresql://user:pass@db.example.com:5432/postgres', source: 'POSTGRES_URL' }
  );
  assert.deepEqual(
    resolvePostgresUrl({
      DATABASE_URL: "'postgresql://primary:secret@main.example.com:6543/postgres'",
      POSTGRES_URL: 'postgresql://fallback:secret@fb.example.com:5432/postgres',
    }),
    { url: 'postgresql://primary:secret@main.example.com:6543/postgres', source: 'DATABASE_URL' }
  );
  assert.deepEqual(
    resolvePostgresUrl({
      SUPABASE_DB_URL: 'postgres://supa:pass@aws.pooler.supabase.com:6543/postgres',
    }),
    { url: 'postgres://supa:pass@aws.pooler.supabase.com:6543/postgres', source: 'SUPABASE_DB_URL' }
  );

  const info = getPostgresEnvInfo({
    DATABASE_URL: '"postgresql://supersecretuser:supersecretpass@aws-0-eu.pooler.supabase.com:6543/postgres"',
  });
  assert.equal(info.configured, true);
  assert.equal(info.source, 'DATABASE_URL');
  assert.equal(info.schemeValid, true);
  assert.equal(info.sslEnabled, true);
  assert.equal(info.host, 'aws-0-eu.pooler.supabase.com');
  assert.equal(info.port, '6543');
  assert.equal(JSON.stringify(info).includes('supersecret'), false);

  const sanitized = sanitizeDbError(
    new Error('connect ECONNREFUSED postgresql://admin:myTopSecretPass@db.host:5432/postgres password=myTopSecretPass')
  );
  assert.equal(sanitized.includes('myTopSecretPass'), false);
  assert.ok(sanitized.includes('***:***@'));
  assert.ok(sanitized.includes('password=***'));
});

test('initPostgres and getStorageMode honestly report failure for unreachable host and never return tmp', async () => {
  const prevUrl = process.env.DATABASE_URL;
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.DATABASE_URL = 'postgresql://fakeuser:fakepass@127.0.0.1:1/postgres';
  delete process.env.NODE_ENV;

  try {
    const pgMod = await import('./postgres.ts');
    const status = await pgMod.initPostgres();
    assert.equal(status.configured, true);
    assert.equal(status.connected, false);
    assert.equal(status.envSource, 'DATABASE_URL');
    assert.ok(status.error && !status.error.includes('fakepass'));
    assert.equal(pgMod.getStorageMode(), 'postgres_error');
    assert.notEqual(pgMod.getStorageMode(), 'tmp');
  } finally {
    if (prevUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevUrl;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    const pgMod = await import('./postgres.ts');
    await pgMod.initPostgres();
  }
});

test('admin credential, admin user, and session token survive simulated restart with persistent secret', async () => {
  const tmpFile = path.join(os.tmpdir(), `baronbet-admin-persist-${Date.now()}.json`);
  const prevDb = process.env.BARONBET_DB_FILE;
  const prevSecret = process.env.SESSION_SECRET;
  const prevVercel = process.env.VERCEL;
  process.env.BARONBET_DB_FILE = tmpFile;
  process.env.SESSION_SECRET = 'test-persistent-secret-key-at-least-32-chars';
  delete process.env.VERCEL;

  try {
    const store1 = (await import(`./store.ts?adm1=${Date.now()}`)) as typeof import('./store.ts');
    const pw = store1.hashPassword('GucluAdminSifresi99!');
    let token = '';

    await store1.withDbWrite((db) => {
      const now = new Date().toISOString();
      const adminUser: import('./store.ts').StoredUser = {
        id: 'adm_persist_1',
        username: 'BaronOwner',
        usernameLower: 'baronowner',
        email: 'owner@baronbet.local',
        emailLower: 'owner@baronbet.local',
        emailVerified: true,
        passwordHash: pw.hash,
        passwordSalt: pw.salt,
        avatarUrl: 'preset:crown-gold',
        role: 'admin',
        status: 'active',
        chips: 10000,
        favorites: [],
        createdAt: now,
        lastActiveAt: now,
        lastDailyBonusAt: null,
        totalSpins: 0,
        totalWon: 0,
        totalWagered: 0,
        biggestWin: 0,
      };
      db.users.push(adminUser);
      db.adminCredential = {
        hash: pw.hash,
        salt: pw.salt,
        claimedAt: now,
        claimedByUserId: adminUser.id,
        claimedByUsername: adminUser.username,
      };
      db.settings.supportTelegram = '@baronbet_destek';
      token = store1.signSessionToken(adminUser);
    });

    // Simulate cold restart by loading a fresh store module instance against the same DB file
    const store2 = (await import(`./store.ts?adm2=${Date.now()}`)) as typeof import('./store.ts');
    const reloaded = store2.loadDb();
    assert.ok(reloaded.adminCredential, 'adminCredential must survive restart');
    assert.equal(reloaded.adminCredential?.claimedByUserId, 'adm_persist_1');
    assert.equal(reloaded.settings.supportTelegram, '@baronbet_destek');
    const adminReloaded = reloaded.users.find((u) => u.id === 'adm_persist_1');
    assert.equal(adminReloaded?.role, 'admin');
    const verified = store2.verifySessionToken(token);
    assert.equal(verified?.sub, 'adm_persist_1');
    assert.equal(verified?.role, 'admin');
  } finally {
    if (prevDb === undefined) delete process.env.BARONBET_DB_FILE;
    else process.env.BARONBET_DB_FILE = prevDb;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    try {
      fs.unlinkSync(tmpFile);
      fs.unlinkSync(`${tmpFile}.bak`);
    } catch {
      // ignore cleanup
    }
  }
});

