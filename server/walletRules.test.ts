import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConversationId,
  canUsersExchangeDirectMessages,
  deductPlayableBalance,
  formatPlayableBetNote,
  isApprovedActiveSeller,
  sanitizeChatBody,
} from './walletRules.ts';

test('deductPlayableBalance draws from chips first and preserves withdrawableBalance', () => {
  const user = { chips: 100, withdrawableBalance: 250 };
  const out = deductPlayableBalance(user, 60);
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.fromChips, 60);
    assert.equal(out.fromWithdrawable, 0);
    assert.equal(out.chipsAfter, 40);
    assert.equal(out.withdrawableAfter, 250);
  }
  assert.equal(user.chips, 40);
  assert.equal(user.withdrawableBalance, 250);
});

test('deductPlayableBalance uses withdrawableBalance to cover shortfall when chips run low', () => {
  const user = { chips: 20, withdrawableBalance: 100 };
  const out = deductPlayableBalance(user, 50);
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.fromChips, 20);
    assert.equal(out.fromWithdrawable, 30);
    assert.equal(out.chipsAfter, 0);
    assert.equal(out.withdrawableAfter, 70);
  }
  assert.equal(user.chips, 0);
  assert.equal(user.withdrawableBalance, 70);
});

test('deductPlayableBalance spends withdrawableBalance when normal chips are zero', () => {
  const user = { chips: 0, withdrawableBalance: 80 };
  const out = deductPlayableBalance(user, 25);
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.fromChips, 0);
    assert.equal(out.fromWithdrawable, 25);
    assert.equal(out.chipsAfter, 0);
    assert.equal(out.withdrawableAfter, 55);
  }
  assert.equal(user.chips, 0);
  assert.equal(user.withdrawableBalance, 55);
});

test('deductPlayableBalance rejects bet when chips + withdrawableBalance are insufficient without mutating balances', () => {
  const user = { chips: 15, withdrawableBalance: 20 };
  const out = deductPlayableBalance(user, 50);
  assert.equal(out.ok, false);
  if (!out.ok) {
    assert.equal(out.available, 35);
  }
  assert.equal(user.chips, 15);
  assert.equal(user.withdrawableBalance, 20);
});

test('formatPlayableBetNote annotates only when withdrawableBalance is used', () => {
  assert.equal(formatPlayableBetNote('Rulet bahsi', 0), 'Rulet bahsi');
  assert.match(formatPlayableBetNote('Rulet bahsi', 30), /Çekilebilir TL: 30 TL/);
});

test('messaging authorization allows only active approved seller <-> member conversations', () => {
  const member = { id: 'u1', role: 'user' as const, status: 'active' as const };
  const otherMember = { id: 'u2', role: 'user' as const, status: 'active' as const };
  const activeSeller = { id: 's1', role: 'seller' as const, status: 'active' as const };
  const suspendedSeller = { id: 's2', role: 'seller' as const, status: 'suspended' as const };

  assert.equal(isApprovedActiveSeller(activeSeller), true);
  assert.equal(isApprovedActiveSeller(suspendedSeller), false);
  assert.equal(isApprovedActiveSeller(member), false);

  const ok1 = canUsersExchangeDirectMessages(member, activeSeller);
  assert.equal(ok1.ok, true);
  if (ok1.ok) assert.equal(buildConversationId(ok1.memberId, ok1.sellerId), 'm:u1|s:s1');

  const ok2 = canUsersExchangeDirectMessages(activeSeller, member);
  assert.equal(ok2.ok, true);

  assert.equal(canUsersExchangeDirectMessages(member, otherMember).ok, false);
  assert.equal(canUsersExchangeDirectMessages(member, suspendedSeller).ok, false);
  assert.equal(canUsersExchangeDirectMessages(member, member).ok, false);
});

test('sanitizeChatBody strips control characters and trims cleanly', () => {
  assert.equal(sanitizeChatBody('  Merhaba\u0000\r\nDünya  '), 'Merhaba\nDünya');
  assert.equal(sanitizeChatBody(null), '');
});

test('calculateWithdrawableWinBonus credits 20% of positive wins', async () => {
  const { calculateWithdrawableWinBonus } = await import('./walletRules.ts');
  const { WITHDRAWABLE_WIN_RATE, SOCIAL_ONLY_MODE } = await import('../src/shared/types.ts');
  assert.equal(SOCIAL_ONLY_MODE, false);
  assert.equal(WITHDRAWABLE_WIN_RATE, 0.2);
  assert.equal(calculateWithdrawableWinBonus(10000, 0.2), 2000);
  assert.equal(calculateWithdrawableWinBonus(500, WITHDRAWABLE_WIN_RATE), 100);
  assert.equal(calculateWithdrawableWinBonus(0, 0.2), 0);
});

