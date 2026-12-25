import crypto from 'node:crypto';
import type { RiskLevel } from '../src/shared/types.ts';

export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const EMAIL_OTP_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const EMAIL_OTP_MAX_PER_HOUR = 5;

const EPHEMERAL_SIGNAL_SALT =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function hashSignal(rawValue: string | null | undefined, secret: string = EPHEMERAL_SIGNAL_SALT): string | null {
  if (!rawValue) return null;
  const clean = rawValue.trim().toLowerCase();
  if (!clean) return null;
  return crypto.createHmac('sha256', secret).update(clean).digest('hex').slice(0, 32);
}

export function generateSixDigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtpCode(code: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.createHmac('sha256', actualSalt).update(code.trim()).digest('hex');
  return { hash, salt: actualSalt };
}

export function verifyOtpCodeHash(code: string, storedHash: string, storedSalt: string): boolean {
  const expected = Buffer.from(storedHash, 'hex');
  const actual = Buffer.from(hashOtpCode(code, storedSalt).hash, 'hex');
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export interface SignupRiskInput {
  deviceIdHash: string | null;
  ipHash: string | null;
  emailLower: string;
  nowMs: number;
  existingUsers: Array<{
    id: string;
    deviceIdHash?: string | null;
    signupIpHash?: string | null;
    createdAt: string;
    welcomeBonusGranted?: boolean;
  }>;
}

export interface RiskSignalCandidate {
  signalType: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  scoreDelta: number;
  detail: string;
}

export interface SignupRiskEvaluation {
  score: number;
  level: RiskLevel;
  reasons: string[];
  signals: RiskSignalCandidate[];
  requiresTemporaryReview: boolean;
}

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'sharklasers.com',
]);

/**
 * Privacy-safe, fair signup risk evaluation.
 * IMPORTANT POLICY:
 * - Shared Wi-Fi / IP address ALONE must NEVER penalize a user heavily or trigger suspension/review.
 * - Permanent bans are NEVER issued automatically; only temporary 'under_review' for high-risk bursts.
 */
export function evaluateSignupRisk(input: SignupRiskInput): SignupRiskEvaluation {
  const signals: RiskSignalCandidate[] = [];
  const reasons: string[] = [];
  let score = 0;

  const domain = input.emailLower.split('@')[1]?.toLowerCase() ?? '';
  if (domain && DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    score += 35;
    reasons.push(`Geçici e-posta alan adı tespit edildi (${domain}).`);
    signals.push({
      signalType: 'disposable_email_domain',
      severity: 'medium',
      scoreDelta: 35,
      detail: `Geçici e-posta alan adı: ${domain}`,
    });
  }

  const oneDayAgo = input.nowMs - 24 * 60 * 60 * 1000;
  const oneHourAgo = input.nowMs - 60 * 60 * 1000;

  // Shared IP check — strictly informational at low counts so families/cafes/offices are NOT penalized
  if (input.ipHash) {
    const ipRecentHour = input.existingUsers.filter(
      (u) => u.signupIpHash === input.ipHash && new Date(u.createdAt).getTime() >= oneHourAgo
    ).length;
    const ipRecentDay = input.existingUsers.filter(
      (u) => u.signupIpHash === input.ipHash && new Date(u.createdAt).getTime() >= oneDayAgo
    ).length;

    if (ipRecentDay >= 1) {
      // Informational only — score delta = 0 so shared Wi-Fi alone never harms an account!
      signals.push({
        signalType: 'shared_ip_info',
        severity: 'info',
        scoreDelta: 0,
        detail: `Aynı ağ/IP özetinden son 24 saatte ${ipRecentDay} kayıt var (tek başına ceza nedeni değildir).`,
      });
    }

    // Only extreme automated burst (6+ in 1 hour from same IP hash) adds mild review score
    if (ipRecentHour >= 5) {
      score += 30;
      reasons.push(`Aynı ağdan son 1 saatte çok hızlı kayıt trafiği (${ipRecentHour + 1} hesap).`);
      signals.push({
        signalType: 'ip_burst_hour',
        severity: 'medium',
        scoreDelta: 30,
        detail: `Son 1 saatte aynı IP özetinden ${ipRecentHour + 1} kayıt denemesi.`,
      });
    }
  }

  // Consented first-party random browser device ID checks
  if (input.deviceIdHash) {
    const deviceAll = input.existingUsers.filter((u) => u.deviceIdHash === input.deviceIdHash);
    const deviceRecentDay = deviceAll.filter(
      (u) => new Date(u.createdAt).getTime() >= oneDayAgo
    ).length;
    const deviceBonusCount = deviceAll.filter((u) => Boolean(u.welcomeBonusGranted)).length;

    if (deviceRecentDay >= 2) {
      score += 45;
      reasons.push(`Aynı cihaz belirtecinden son 24 saatte ${deviceRecentDay + 1} hesap açıldı.`);
      signals.push({
        signalType: 'device_burst_24h',
        severity: 'high',
        scoreDelta: 45,
        detail: `Aynı cihaz belirteci ile 24 saat içinde ${deviceRecentDay + 1} kayıt.`,
      });
    } else if (deviceAll.length >= 1) {
      score += 15;
      reasons.push('Bu tarayıcıda daha önce oluşturulmuş başka bir hesap mevcut.');
      signals.push({
        signalType: 'device_shared_info',
        severity: 'low',
        scoreDelta: 15,
        detail: `Aynı cihaz belirteci ile kayıtlı ${deviceAll.length} mevcut hesap.`,
      });
    }

    if (deviceBonusCount >= 2) {
      score += 30;
      reasons.push('Aynı cihazda daha önce birden fazla hoş geldin bonusu alınmış.');
      signals.push({
        signalType: 'device_bonus_repeat',
        severity: 'high',
        scoreDelta: 30,
        detail: `Aynı cihaz belirteciyle ${deviceBonusCount} kez hoş geldin bonusu alınmış.`,
      });
    }
  }

  const clampedScore = Math.min(100, Math.max(0, score));
  const level: RiskLevel =
    clampedScore >= 60 ? 'high' : clampedScore >= 30 ? 'medium' : 'low';

  // Only high risk triggers TEMPORARY review — never permanent ban automatically!
  const requiresTemporaryReview = clampedScore >= 60;

  return {
    score: clampedScore,
    level,
    reasons,
    signals,
    requiresTemporaryReview,
  };
}

export interface WelcomeBonusCheckInput {
  userId: string;
  emailLower: string;
  emailVerified: boolean;
  phoneE164: string | null;
  phoneVerified: boolean;
  status: string;
  userAlreadyGranted: boolean;
  existingGrants: Array<{
    userId: string;
    verifiedEmailLower: string;
    verifiedPhoneE164?: string | null;
  }>;
}

export interface WelcomeBonusCheckResult {
  eligible: boolean;
  reason?: string;
  code?:
    | 'EMAIL_NOT_VERIFIED'
    | 'ACCOUNT_NOT_ACTIVE'
    | 'ALREADY_GRANTED_USER'
    | 'ALREADY_GRANTED_EMAIL'
    | 'ALREADY_GRANTED_PHONE';
}

export function checkWelcomeBonusEligibility(
  input: WelcomeBonusCheckInput
): WelcomeBonusCheckResult {
  if (!input.emailVerified) {
    return {
      eligible: false,
      code: 'EMAIL_NOT_VERIFIED',
      reason: '50 TL hoş geldin bonusu için önce e-posta adresinizi doğrulamanız gerekir.',
    };
  }
  if (input.status !== 'active') {
    return {
      eligible: false,
      code: 'ACCOUNT_NOT_ACTIVE',
      reason: 'Hesabınız aktif olmadığı için hoş geldin bonusu tanımlanamıyor.',
    };
  }
  if (input.userAlreadyGranted) {
    return {
      eligible: false,
      code: 'ALREADY_GRANTED_USER',
      reason: 'Bu hesap hoş geldin bonusunu daha önce almış.',
    };
  }
  if (input.existingGrants.some((g) => g.userId === input.userId)) {
    return {
      eligible: false,
      code: 'ALREADY_GRANTED_USER',
      reason: 'Bu kullanıcı kimliği için hoş geldin bonusu kaydı zaten mevcut.',
    };
  }
  const emailLower = input.emailLower.trim().toLowerCase();
  if (input.existingGrants.some((g) => g.verifiedEmailLower.toLowerCase() === emailLower)) {
    return {
      eligible: false,
      code: 'ALREADY_GRANTED_EMAIL',
      reason: 'Bu e-posta adresiyle hoş geldin bonusu daha önce alınmış.',
    };
  }
  if (
    input.phoneVerified &&
    input.phoneE164 &&
    input.existingGrants.some((g) => g.verifiedPhoneE164 && g.verifiedPhoneE164 === input.phoneE164)
  ) {
    return {
      eligible: false,
      code: 'ALREADY_GRANTED_PHONE',
      reason: 'Bu doğrulanmış telefon numarasıyla hoş geldin bonusu daha önce alınmış.',
    };
  }
  return { eligible: true };
}

export function isSessionInvalidatedByPasswordReset(
  sessionIssuedAtMs: number,
  passwordResetAtIso: string | null | undefined
): boolean {
  if (!passwordResetAtIso) return false;
  const resetMs = new Date(passwordResetAtIso).getTime();
  if (!Number.isFinite(resetMs)) return false;
  return sessionIssuedAtMs < resetMs;
}

export interface TelegramSupportNormalized {
  valid: boolean;
  handle: string | null;
  url: string | null;
  error?: string;
}

/**
 * Strictly validates an Admin Telegram support address.
 * Accepts empty string (clears setting), "@username", "username", or "https://t.me/username".
 * Rejects javascript:, http:, query strings, paths, or unsafe characters.
 */
export function normalizeTelegramSupportUrl(raw: string | null | undefined): TelegramSupportNormalized {
  if (raw === null || raw === undefined) {
    return { valid: true, handle: null, url: null };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, handle: null, url: null };
  }

  let candidate = trimmed;
  if (/^https:\/\/(?:www\.)?(?:t\.me|telegram\.me)\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:') {
        return { valid: false, handle: null, url: null, error: 'Telegram adresi yalnızca https://t.me/kullaniciadi veya @kullaniciadi olabilir.' };
      }
      if (parsed.search || parsed.hash) {
        return { valid: false, handle: null, url: null, error: 'Telegram adresinde ek parametre kullanılamaz.' };
      }
      candidate = parsed.pathname.replace(/^\/+|\/+$/g, '');
    } catch {
      return { valid: false, handle: null, url: null, error: 'Geçersiz Telegram bağlantısı.' };
    }
  } else if (/^[a-z]+:/i.test(candidate)) {
    return { valid: false, handle: null, url: null, error: 'Telegram adresi yalnızca @kullaniciadi veya https://t.me/kullaniciadi formatında olmalıdır.' };
  } else if (candidate.startsWith('@')) {
    candidate = candidate.slice(1);
  }

  if (!/^[a-zA-Z0-9_]{5,32}$/.test(candidate)) {
    return {
      valid: false,
      handle: null,
      url: null,
      error: 'Geçerli bir Telegram kullanıcı adı girin (5-32 karakter; yalnızca harf, rakam ve alt çizgi).',
    };
  }

  return {
    valid: true,
    handle: `@${candidate}`,
    url: `https://t.me/${candidate}`,
  };
}

export interface RegistrationConflictCandidate {
  id: string;
  usernameLower: string;
  emailLower: string;
  phoneE164?: string | null;
  role: 'user' | 'seller' | 'admin';
}

export interface RegistrationConflictCheck {
  ok: boolean;
  code?: 'DUPLICATE_USERNAME' | 'DUPLICATE_EMAIL' | 'DUPLICATE_PHONE' | 'PROTECTED_ADMIN';
  error?: string;
}

/**
 * Ensures new user registrations strictly cannot duplicate any existing username, email, or phone
 * (verified OR unverified when provided), and guarantees admin accounts can NEVER be overwritten.
 */
export function checkRegistrationConflicts(
  existingUsers: RegistrationConflictCandidate[],
  candidate: { usernameLower: string; emailLower: string; phoneE164?: string | null }
): RegistrationConflictCheck {
  const uname = candidate.usernameLower.trim().toLowerCase();
  const email = candidate.emailLower.trim().toLowerCase();
  const phone = candidate.phoneE164 ? candidate.phoneE164.trim() : null;

  for (const u of existingUsers) {
    if (u.usernameLower === uname) {
      if (u.role === 'admin') {
        return {
          ok: false,
          code: 'PROTECTED_ADMIN',
          error: 'Bu kullanıcı adı korumalı yönetici hesabına aittir ve kayıt işlemiyle kullanılamaz.',
        };
      }
      return {
        ok: false,
        code: 'DUPLICATE_USERNAME',
        error: 'Bu kullanıcı adı zaten kullanılıyor.',
      };
    }
    if (u.emailLower === email) {
      if (u.role === 'admin') {
        return {
          ok: false,
          code: 'PROTECTED_ADMIN',
          error: 'Bu e-posta adresi korumalı yönetici hesabına aittir ve yeni hesap açılamaz.',
        };
      }
      return {
        ok: false,
        code: 'DUPLICATE_EMAIL',
        error: 'Bu e-posta adresi zaten başka bir hesapta kayıtlı.',
      };
    }
    if (phone && u.phoneE164 && u.phoneE164 === phone) {
      if (u.role === 'admin') {
        return {
          ok: false,
          code: 'PROTECTED_ADMIN',
          error: 'Bu telefon numarası korumalı yönetici hesabına aittir ve yeni hesap açılamaz.',
        };
      }
      return {
        ok: false,
        code: 'DUPLICATE_PHONE',
        error: 'Bu telefon numarası zaten başka bir hesapta kayıtlı.',
      };
    }
  }
  return { ok: true };
}

/**
 * In production or serverless environments (Vercel), ephemeral JSON / /tmp storage loses
 * admin/user accounts on cold start. Refuse writes instead of silently falling back.
 */
export function shouldBlockEphemeralWrite(input: {
  isVercel: boolean;
  isProduction?: boolean;
  dbConfigured: boolean;
  dbConnected: boolean;
}): { blocked: boolean; error?: string } {
  if (!input.isVercel && !input.isProduction) {
    return { blocked: false };
  }
  if (!input.dbConfigured) {
    return {
      blocked: true,
      error:
        'Üretim/Vercel ortamında geçici JSON veya /tmp depolamasına geri dönülemez. Verilerin ve yönetici hesabının sıfırlanmaması için Supabase PostgreSQL (DATABASE_URL) ortam değişkenini ayarlayın ve db/schema.sql dosyasını çalıştırın.',
    };
  }
  if (!input.dbConnected) {
    return {
      blocked: true,
      error:
        'Supabase PostgreSQL (DATABASE_URL) bağlantısı kurulamadı. Geçici dosyaya sessizce geri dönülmesini önlemek için işlem durduruldu. Bağlantı adresini ve db/schema.sql kurulumunu kontrol edin.',
    };
  }
  return { blocked: false };
}

