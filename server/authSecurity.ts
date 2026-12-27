export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_MS = 10 * 60 * 1000; // 10 minutes
export const TEMP_PASSWORD_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface LoginLockState {
  failedLoginAttempts?: number;
  lockedUntil?: string | null;
}

export function isLoginLocked(
  state: LoginLockState,
  nowMs = Date.now()
): { locked: boolean; remainingMs: number; remainingSec: number } {
  if (!state.lockedUntil) {
    return { locked: false, remainingMs: 0, remainingSec: 0 };
  }
  const lockedUntilMs = new Date(state.lockedUntil).getTime();
  if (!Number.isFinite(lockedUntilMs) || lockedUntilMs <= nowMs) {
    return { locked: false, remainingMs: 0, remainingSec: 0 };
  }
  const remainingMs = lockedUntilMs - nowMs;
  return {
    locked: true,
    remainingMs,
    remainingSec: Math.ceil(remainingMs / 1000),
  };
}

export function registerFailedLoginAttempt(
  state: LoginLockState,
  nowMs = Date.now(),
  maxAttempts = MAX_FAILED_LOGIN_ATTEMPTS,
  lockoutMs = LOGIN_LOCKOUT_MS
): { failedLoginAttempts: number; lockedUntil: string | null; lockedNow: boolean } {
  const prevLockExpired = state.lockedUntil
    ? new Date(state.lockedUntil).getTime() <= nowMs
    : false;
  const baseCount = prevLockExpired ? 0 : Math.max(0, state.failedLoginAttempts ?? 0);
  const nextCount = baseCount + 1;
  if (nextCount >= maxAttempts) {
    return {
      failedLoginAttempts: nextCount,
      lockedUntil: new Date(nowMs + lockoutMs).toISOString(),
      lockedNow: true,
    };
  }
  return {
    failedLoginAttempts: nextCount,
    lockedUntil: null,
    lockedNow: false,
  };
}

export interface TempPasswordRecord {
  tempPasswordHash?: string | null;
  tempPasswordSalt?: string | null;
  tempPasswordExpiresAt?: string | null;
  tempPasswordUsed?: boolean;
}

export function canEvaluateTempPassword(
  record: TempPasswordRecord,
  nowMs = Date.now()
): { usable: boolean; reason?: 'missing' | 'used' | 'expired' } {
  if (!record.tempPasswordHash || !record.tempPasswordSalt || !record.tempPasswordExpiresAt) {
    return { usable: false, reason: 'missing' };
  }
  if (record.tempPasswordUsed) {
    return { usable: false, reason: 'used' };
  }
  const expMs = new Date(record.tempPasswordExpiresAt).getTime();
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return { usable: false, reason: 'expired' };
  }
  return { usable: true };
}
