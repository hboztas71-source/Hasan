import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REFERRAL_REWARD_CHIPS,
  checkReferralEligibility,
  generateReferralCode,
  normalizeReferralCode,
} from './referralEngine.ts';

test('generateReferralCode produces deterministic uppercase RYL code from userId', () => {
  const a = generateReferralCode('usr_123');
  const b = generateReferralCode('usr_123');
  assert.equal(a, b);
  assert.match(a, /^RYL[0-9A-F]{6}$/);
});

test('normalizeReferralCode cleans valid codes and rejects short/empty input', () => {
  assert.equal(normalizeReferralCode('  ryl-ab1234 '), 'RYLAB1234');
  assert.equal(normalizeReferralCode('123'), '');
  assert.equal(normalizeReferralCode(null), '');
});

test('checkReferralEligibility prevents self-referral, duplicate payouts, and inactive accounts', () => {
  const referrer = { id: 'usr_ref', status: 'active', role: 'user' };
  const ok = checkReferralEligibility({
    newUserId: 'usr_new',
    newUserStatus: 'active',
    referrer,
    existingRewards: [],
  });
  assert.equal(ok.eligible, true);
  assert.equal(ok.amount, DEFAULT_REFERRAL_REWARD_CHIPS);

  assert.equal(
    checkReferralEligibility({
      newUserId: 'usr_ref',
      newUserStatus: 'active',
      referrer,
      existingRewards: [],
    }).eligible,
    false
  );

  assert.equal(
    checkReferralEligibility({
      newUserId: 'usr_new',
      newUserStatus: 'active',
      referrer,
      existingRewards: [
        {
          id: 'ref_1',
          referrerUserId: 'usr_ref',
          referrerUsername: 'ali',
          inviteeUserId: 'usr_new',
          inviteeUsername: 'veli',
          referralCode: 'RYL123456',
          amount: 25,
          txId: 'tx_1',
          createdAt: new Date().toISOString(),
        },
      ],
    }).eligible,
    false
  );

  assert.equal(
    checkReferralEligibility({
      newUserId: 'usr_new2',
      newUserStatus: 'under_review',
      referrer,
      existingRewards: [],
    }).eligible,
    false
  );
});
