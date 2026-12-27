import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'baronbet_session';
export const SESSION_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days

/**
 * Normalizes Turkish & international phone numbers into strict E.164 format (+905XXXXXXXXX).
 * Returns null if invalid.
 */
export function normalizePhoneE164(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const stripped = raw.replace(/[\s\-().]+/g, '').trim();
  if (!stripped) return null;

  let normalized = stripped;
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`;
  } else if (/^05\d{9}$/.test(normalized)) {
    normalized = `+90${normalized.slice(1)}`;
  } else if (/^5\d{9}$/.test(normalized)) {
    normalized = `+90${normalized}`;
  } else if (/^905\d{9}$/.test(normalized)) {
    normalized = `+${normalized}`;
  }

  if (!/^\+[1-9]\d{9,14}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function maskPhoneE164(phoneE164: string): string {
  if (phoneE164.length < 7) return '***';
  return `${phoneE164.slice(0, 5)}***${phoneE164.slice(-4)}`;
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(code: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
  return { hash, salt };
}

export function verifyOtpCode(code: string, storedHash: string, storedSalt: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const { hash } = hashOtpCode(code, storedSalt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function buildSessionCookieHeader(
  token: string,
  maxAgeSec = SESSION_COOKIE_MAX_AGE_SEC,
  isHttps = true
): string {
  const securityFlags = isHttps ? 'HttpOnly; Secure; SameSite=None; Partitioned' : 'HttpOnly; SameSite=Lax';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; ${securityFlags}`;
}

export function buildClearSessionCookieHeader(isHttps = true): string {
  const securityFlags = isHttps ? 'HttpOnly; Secure; SameSite=None; Partitioned' : 'HttpOnly; SameSite=Lax';
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; ${securityFlags}`;
}

export function isTrustedCookieMutationOrigin(params: {
  origin?: string;
  host?: string;
  forwardedHost?: string;
  xRequestedWith?: string;
}): boolean {
  if (params.xRequestedWith && params.xRequestedWith.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const origin = params.origin?.trim();
  if (!origin) return false;
  try {
    const parsedOrigin = new URL(origin);
    const allowedHosts = new Set<string>();
    if (params.host) allowedHosts.add(params.host.split(',')[0].trim().toLowerCase());
    if (params.forwardedHost) allowedHosts.add(params.forwardedHost.split(',')[0].trim().toLowerCase());
    return allowedHosts.has(parsedOrigin.host.toLowerCase());
  } catch {
    return false;
  }
}

export function isValidUsername(raw: string): boolean {
  return /^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(raw);
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw) && raw.length <= 120;
}

const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/**
 * Generates a readable, cryptographically random one-time temporary password.
 * Avoids ambiguous characters (0, O, 1, l, I).
 */
export function generateTemporaryPassword(length = 10): string {
  const safeLen = Math.max(8, Math.min(20, length));
  let out = '';
  for (let i = 0; i < safeLen; i += 1) {
    out += TEMP_PASSWORD_ALPHABET[crypto.randomInt(0, TEMP_PASSWORD_ALPHABET.length)];
  }
  return out;
}

export function validatePasswordStrength(password: string): { ok: boolean; error?: string } {
  if (typeof password !== 'string' || password.length < 6) {
    return { ok: false, error: 'Şifre en az 6 karakter olmalıdır.' };
  }
  if (password.length > 100) {
    return { ok: false, error: 'Şifre en fazla 100 karakter olabilir.' };
  }
  return { ok: true };
}

