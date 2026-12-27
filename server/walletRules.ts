import type { AccountStatus, UserRole } from '../src/shared/types.ts';

export type PlayableBalanceHolder = {
  chips: number;
  withdrawableBalance?: number;
};

export type DeductPlayableOutcome =
  | {
      ok: true;
      fromChips: number;
      fromWithdrawable: number;
      chipsAfter: number;
      withdrawableAfter: number;
    }
  | {
      ok: false;
      available: number;
      chips: number;
      withdrawableBalance: number;
    };

/**
 * Deducts a game wager from normal balance (`chips`) first.
 * When `chips` runs out or is insufficient, automatically uses `withdrawableBalance`
 * (`Çekilebilir TL`) to cover the remaining amount. Never leaves negative balances.
 */
export function deductPlayableBalance(
  user: PlayableBalanceHolder,
  rawAmount: number
): DeductPlayableOutcome {
  const amount = Math.max(0, Math.round(rawAmount));
  const chips = Math.max(0, Math.round(Number.isFinite(user.chips) ? user.chips : 0));
  const withdrawable = Math.max(
    0,
    Math.round(
      typeof user.withdrawableBalance === 'number' && Number.isFinite(user.withdrawableBalance)
        ? user.withdrawableBalance
        : 0
    )
  );

  if (amount <= 0) {
    return {
      ok: true,
      fromChips: 0,
      fromWithdrawable: 0,
      chipsAfter: chips,
      withdrawableAfter: withdrawable,
    };
  }

  const totalAvailable = chips + withdrawable;
  if (totalAvailable < amount) {
    return {
      ok: false,
      available: totalAvailable,
      chips,
      withdrawableBalance: withdrawable,
    };
  }

  const fromChips = Math.min(chips, amount);
  const fromWithdrawable = amount - fromChips;
  const chipsAfter = chips - fromChips;
  const withdrawableAfter = withdrawable - fromWithdrawable;

  user.chips = chipsAfter;
  user.withdrawableBalance = withdrawableAfter;

  return {
    ok: true,
    fromChips,
    fromWithdrawable,
    chipsAfter,
    withdrawableAfter,
  };
}

export function formatPlayableBetNote(base: string, fromWithdrawable: number): string {
  if (fromWithdrawable <= 0) return base;
  return `${base} (Çekilebilir TL: ${fromWithdrawable.toLocaleString('tr-TR')} TL)`;
}

export function isApprovedActiveSeller(user: { role: UserRole; status: AccountStatus } | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'seller' && user.status === 'active';
}

export function canUsersExchangeDirectMessages(
  sender: { id: string; role: UserRole; status: AccountStatus },
  recipient: { id: string; role: UserRole; status: AccountStatus }
): { ok: true; memberId: string; sellerId: string } | { ok: false; error: string } {
  if (sender.id === recipient.id) {
    return { ok: false, error: 'Kendinize mesaj gönderemezsiniz.' };
  }
  if (sender.status !== 'active' && sender.role !== 'admin') {
    return { ok: false, error: 'Hesabınız aktif olmadığı için mesaj gönderemezsiniz.' };
  }
  const senderIsSeller = isApprovedActiveSeller(sender);
  const recipientIsSeller = isApprovedActiveSeller(recipient);
  const senderIsMember = sender.role === 'user' || sender.role === 'admin';
  const recipientIsMember = recipient.role === 'user' || recipient.role === 'admin';

  if (senderIsMember && recipientIsSeller) {
    return { ok: true, memberId: sender.id, sellerId: recipient.id };
  }
  if (senderIsSeller && recipientIsMember) {
    return { ok: true, memberId: recipient.id, sellerId: sender.id };
  }
  return {
    ok: false,
    error: 'Mesajlaşma yalnızca üyeler ile onaylı ve aktif çip satıcıları arasında kullanılabilir.',
  };
}

export function buildConversationId(memberId: string, sellerId: string): string {
  return `m:${memberId}|s:${sellerId}`;
}

export function sanitizeChatBody(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export const SOCIAL_ONLY_DISABLED_MESSAGE =
  'BARONBET yalnızca ücretsiz, nakde çevrilemeyen sosyal oyun çipi kullanır. Para yatırma, para çekme, IBAN kaydı ve nakit karşılığı çip alım/satım işlemleri devre dışıdır.';

/**
 * Calculates the active 20% withdrawable TL bonus credited from game wins.
 */
export function calculateWithdrawableWinBonus(totalWin: number, rate = 0.2): number {
  if (!Number.isFinite(totalWin) || totalWin <= 0) return 0;
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  return Math.max(0, Math.round(totalWin * rate));
}

