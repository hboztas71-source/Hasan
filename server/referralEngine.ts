import crypto from 'node:crypto';
import type { ReferralRewardRecord } from '../src/shared/types.ts';

export const DEFAULT_REFERRAL_REWARD_CHIPS = 25;

export function generateReferralCode(seed?: string): string {
  if (seed) {
    const digest = crypto.createHash('sha256').update(seed).digest('hex').toUpperCase();
    return `RYL${digest.slice(0, 6)}`;
  }
  return `RYL${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 5 || cleaned.length > 16) return '';
  return cleaned;
}

export function checkReferralEligibility(params: {
  newUserId: string;
  newUserStatus: string;
  referrer: { id: string; status: string; role: string } | null;
  existingRewards: ReferralRewardRecord[];
  rewardAmount?: number;
}): { eligible: boolean; reason?: string; amount: number } {
  const amount = Math.max(0, Math.round(params.rewardAmount ?? DEFAULT_REFERRAL_REWARD_CHIPS));
  if (amount <= 0) {
    return { eligible: false, reason: 'Davet ödülü şu anda kapalı.', amount: 0 };
  }
  if (!params.referrer) {
    return { eligible: false, reason: 'Geçersiz davet kodu.', amount: 0 };
  }
  if (params.referrer.id === params.newUserId) {
    return { eligible: false, reason: 'Kendi davet kodunuz kullanılamaz.', amount: 0 };
  }
  if (params.referrer.status !== 'active') {
    return { eligible: false, reason: 'Davet eden hesap aktif değil.', amount: 0 };
  }
  if (params.newUserStatus !== 'active') {
    return { eligible: false, reason: 'Yeni hesap incelemede olduğu için ödül bekletildi.', amount: 0 };
  }
  const alreadyRewarded = params.existingRewards.some((r) => r.inviteeUserId === params.newUserId);
  if (alreadyRewarded) {
    return { eligible: false, reason: 'Bu kullanıcı için davet ödülü zaten tanımlandı.', amount: 0 };
  }
  return { eligible: true, amount };
}
