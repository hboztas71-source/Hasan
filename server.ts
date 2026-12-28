import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { GAME_MAP, SLOT_GAMES } from './src/shared/gamesCatalog.ts';
import { SPECIAL_GAME_MAP } from './src/shared/arcadeCatalog.ts';
import crypto from 'node:crypto';
import {
  ONE_TIME_WELCOME_CHIPS,
  deriveSafeUsername,
  getGoogleAuthStatus,
  isSafeSellerRoleToggle,
  shouldGrantOneTimeWelcomeBonus,
  verifyGoogleIdToken,
} from './server/googleAuth.ts';
import {
  MIN_MEMBER_CHIP_SELL,
  WITHDRAWAL_LIMITS,
  WITHDRAWABLE_WIN_RATE,
  type AbuseReport,
  type AccountAppeal,
  type AccountStatus,
  type AdminAuditLog,
  type AdminMarketplaceOverview,
  type AdminOverview,
  type AdminSecurityOverview,
  type AdminSetupState,
  type ApprovedSellerProfile,
  type BaccaratBetType,
  type BlackjackRoundState,
  type ChatConversationSummary,
  type ChatMessage,
  type ChipTransaction,
  type DepositOrder,
  type PaymentGatewayStatus,
  type PlayingCard,
  type PublicSellerDirectoryItem,
  type ReferralRewardRecord,
  type RiskSignal,
  type RouletteBetType,
  type ScratchBundleResult,
  type SellerApplication,
  type SellerOverview,
  type SellerTransactionRecord,
  type SpinRecord,
  type WelcomeBonusGrant,
  type WithdrawalRequest,
} from './src/shared/types.ts';
import { runSlotSpin } from './server/slotEngine.ts';
import {
  FRUIT_POP_MULTIPLIERS,
  HORSE_ROSTER,
  LUCKY_WHEEL_SEGMENTS,
  MEMORY_MAX_MOVES,
  MEMORY_SYMBOLS,
  createFruitPopBoard,
  createMemoryBoard,
  isRocketCashoutValid,
  rollCardMatch,
  rollHorseRace,
  rollLuckyWheel,
  rollRocketCrashPoint,
  scoreMemoryCompletion,
} from './server/miniGamesEngine.ts';
import {
  OKEY_ENTRY_BETS,
  OKEY_TURBO_TABLES,
  abandonOkeyRound,
  addPlayerChat,
  createOkeyRound,
  discardOkeyTile,
  drawOkeyTile,
  layOffOkeyTile,
  openOkeyMelds,
  toOkeyPublicState,
} from './server/okeyEngine.ts';
import {
  DEFAULT_REFERRAL_REWARD_CHIPS,
  checkReferralEligibility,
  generateReferralCode,
  normalizeReferralCode,
} from './server/referralEngine.ts';
import {
  CHICKEN_MULTIPLIERS,
  FISHING_TARGETS,
  computeScratchBundlePricing,
  rollChickenStep,
  rollFishingShot,
  rollForestArrow,
  rollScratchBundle,
  rollScratchCard,
  rollTwistSpin,
  type FishingTargetKind,
} from './server/arcadeEngine.ts';
import {
  createShuffledDeck,
  dealBaccaratRound,
  isNaturalBlackjack,
  rollRouletteRound,
  scoreBlackjackHand,
  settleBlackjackOutcome,
} from './server/casinoEngine.ts';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  generateOtpCode,
  generateTemporaryPassword,
  hashOtpCode,
  isTrustedCookieMutationOrigin,
  isValidEmail,
  isValidUsername,
  maskPhoneE164,
  normalizePhoneE164,
  parseCookies,
  validatePasswordStrength,
  verifyOtpCode,
} from './server/authUtils.ts';
import {
  TEMP_PASSWORD_TTL_MS,
  canEvaluateTempPassword,
  isLoginLocked,
  registerFailedLoginAttempt,
} from './server/authSecurity.ts';
import {
  SmsNotConfiguredError,
  getSmsStatus,
  sendVerificationSms,
} from './server/smsProvider.ts';
import {
  EmailDeliveryError,
  EmailNotConfiguredError,
  getEmailStatus,
  sendEmailOtp,
  type EmailOtpPurpose,
} from './server/emailProvider.ts';
import {
  EMAIL_OTP_COOLDOWN_MS,
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_MAX_PER_HOUR,
  EMAIL_OTP_TTL_MS,
  EMAIL_OTP_WINDOW_MS,
  checkRegistrationConflicts,
  checkWelcomeBonusEligibility,
  evaluateSignupRisk,
  generateSixDigitCode,
  hashOtpCode as hashEmailOtp,
  hashSignal,
  normalizeTelegramSupportUrl,
  shouldBlockEphemeralWrite,
  verifyOtpCodeHash as verifyEmailOtpHash,
} from './server/securityEngine.ts';
import {
  atomicWelcomeBonusInPostgres,
  ensurePostgresHydrated,
  findUserInPostgresById,
  findUserInPostgresByIdentifier,
  getDatabaseStatus,
  getPostgresEnvInfo,
  getStorageMode,
  hydrateFromPostgres,
  initPostgres,
  isPostgresConnected,
  isPostgresHydrated,
  isProductionRuntime,
  isSessionRevokedInPostgres,
  isVercelRuntime,
  markConversationReadInPostgres,
  revokeSessionInPostgres,
  syncAbuseReportToPostgres,
  syncAdminCredentialToPostgres,
  syncAppealToPostgres,
  syncAuditLogToPostgres,
  syncChatMessageToPostgres,
  syncEmailCodeToPostgres,
  syncGameStatusToPostgres,
  syncRiskSignalToPostgres,
  syncSellerApplicationToPostgres,
  syncSessionToPostgres,
  syncSettingsToPostgres,
  syncSpinRecordToPostgres,
  syncTransactionToPostgres,
  syncUserToPostgres,
  syncWelcomeBonusGrantToPostgres,
} from './server/postgres.ts';
import {
  SOCIAL_ONLY_DISABLED_MESSAGE,
  buildConversationId,
  calculateWithdrawableWinBonus,
  canUsersExchangeDirectMessages,
  deductPlayableBalance,
  formatPlayableBetNote,
  isApprovedActiveSeller,
  sanitizeChatBody,
} from './server/walletRules.ts';
import {
  DEPOSIT_ORDER_TTL_MS,
  MAX_DEPOSIT_ORDER_AMOUNT,
  MIN_DEPOSIT_ORDER_AMOUNT,
  evaluateOrderTransition,
  generateOrderCode,
  validateDepositAmount,
  validateHostedCheckoutUrl,
  verifyPaymentWebhookSignature,
} from './server/paymentVerifier.ts';
import {
  constantTimeStringEqual,
  getSellerStock,
  hashPassword,
  isSessionSecretPersistent,
  loadDb,
  maskIban,
  newId,
  sanitizeAvatar,
  setSellerStock,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
  withDbWrite,
  type StoredUser,
} from './server/store.ts';

interface AuthedRequest extends Request {
  user?: StoredUser;
}

interface RawBodyRequest extends AuthedRequest {
  rawBody?: string;
}

const app = express();
app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '200kb',
    verify: (req, _res, buf) => {
      (req as RawBodyRequest).rawBody = buf.toString('utf8');
    },
  })
);

// Simple in-memory rate limiter for auth and admin endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(key: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const bucketKey = `${key}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(bucketKey);
    if (!existing || existing.resetAt < now) {
      rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyin.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function extractSessionToken(req: Request): { token: string | null; viaCookie: boolean } {
  const bearer = extractBearer(req);
  if (bearer) return { token: bearer, viaCookie: false };
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

function isRequestHttps(req?: Request): boolean {
  if (!req) return isProductionRuntime() || isVercelRuntime();
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return isVercelRuntime();
}

function setSessionCookie(res: Response, token: string, req?: Request): void {
  res.setHeader('Set-Cookie', buildSessionCookieHeader(token, undefined, isRequestHttps(req)));
}

function clearSessionCookie(res: Response, req?: Request): void {
  res.setHeader('Set-Cookie', buildClearSessionCookieHeader(isRequestHttps(req)));
}

function resolvePublicSettings(settings: import('./src/shared/types.ts').SystemSettings): import('./src/shared/types.ts').SystemSettings {
  const fromSetting = normalizeTelegramSupportUrl(settings.supportTelegram);
  const fromEnv = normalizeTelegramSupportUrl(process.env.ADMIN_TELEGRAM);
  const resolvedHandle =
    fromSetting.valid && fromSetting.handle
      ? fromSetting.handle
      : fromEnv.valid && fromEnv.handle
        ? fromEnv.handle
        : '';
  const cleanLabel = (text: string) =>
    text
      .replace(/BARONBET\s+yalnızca eğlence amaçlıdır\.?/gi, 'BARONBET — Hem eğlen hem kazan!')
      .replace(/sanal oyun bakiyesidir\.?/gi, 'Hem eğlen hem kazan!')
      .replace(/sanal oyun bakiyesi/gi, 'hoş geldin bonusu')
      .replace(/sanal TL bakiyesi/gi, 'oyun bakiyesi')
      .replace(/sanal bakiye/gi, 'bakiye')
      .replace(/sanal oyun/gi, 'hem eğlen hem kazan')
      .replace(/sanal çip/gi, 'bakiye')
      .replace(/yalnızca eğlence amaçlıdır\.?/gi, 'Hem eğlen hem kazan!')
      .replace(/Gerçek para,\s*para yatırma,\s*para çekme veya gerçek parasal ödül sistemi bulunmamaktadır\.?\s*/gi, '')
      .replace(/Tüm TL bakiyeleri\s*/gi, '')
      .replace(/(?:hem eğlen hem kazan[!.\s]*){2,}/gi, 'Hem eğlen hem kazan!')
      .replace(/\s{2,}/g, ' ')
      .trim();

  return {
    ...settings,
    siteAnnouncement: cleanLabel(settings.siteAnnouncement || 'Hem eğlen hem kazan!'),
    entertainmentNotice: cleanLabel(settings.entertainmentNotice || 'Hem eğlen hem kazan!'),
    supportTelegram: resolvedHandle,
  };
}

function checkPersistentWriteAllowed(res: Response): boolean {
  const dbStatus = getDatabaseStatus();
  const guard = shouldBlockEphemeralWrite({
    isVercel: isVercelRuntime(),
    isProduction: isProductionRuntime(),
    dbConfigured: dbStatus.configured,
    dbConnected: dbStatus.connected,
  });
  if (guard.blocked) {
    res.status(503).json({
      error: guard.error,
      code: 'PERSISTENT_DB_REQUIRED',
      dbStatus,
    });
    return false;
  }
  return true;
}

// Auto-hydrate from Supabase PostgreSQL on serverless cold starts before handling API calls
app.use('/api', async (_req, _res, next) => {
  try {
    await ensurePostgresHydrated(loadDb());
  } catch {
    // status endpoint will honestly report connection state
  }
  next();
});

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Devam etmek için giriş yapmalısınız.' });
    return;
  }
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (viaCookie && isMutation) {
    const trusted = isTrustedCookieMutationOrigin({
      origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
      forwardedHost: typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined,
      xRequestedWith: typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined,
    });
    if (!trusted) {
      res.status(403).json({ error: 'Geçersiz istek kaynağı doğrulaması.' });
      return;
    }
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    clearSessionCookie(res, req);
    res.status(401).json({ error: 'Oturum süresi doldu. Lütfen tekrar giriş yapın.' });
    return;
  }
  if (isPostgresConnected() && payload.jti) {
    const revokedInDb = await isSessionRevokedInPostgres(payload.jti);
    if (revokedInDb) {
      clearSessionCookie(res, req);
      res.status(401).json({ error: 'Oturumunuz sonlandırılmış. Lütfen tekrar giriş yapın.' });
      return;
    }
  }
  const db = loadDb();
  let user = db.users.find((u) => u.id === payload.sub);
  if (!user && isPostgresConnected()) {
    const fetched = await findUserInPostgresById(payload.sub);
    if (fetched) {
      db.users.push(fetched);
      user = fetched;
    }
  }
  if (!user) {
    clearSessionCookie(res, req);
    res.status(401).json({ error: 'Kullanıcı hesabı bulunamadı.' });
    return;
  }
  if (user.status === 'suspended' || user.status === 'banned') {
    res.status(403).json({ error: user.restrictionReason || 'Hesabınız yönetici tarafından kısıtlanmıştır.' });
    return;
  }
  if (user.mustChangePassword) {
    const cleanPath = (req.originalUrl || req.url || '').split('?')[0];
    const allowedWhileMustChange =
      cleanPath === '/api/me' ||
      cleanPath === '/api/me/change-password' ||
      cleanPath === '/api/auth/logout' ||
      cleanPath === '/api/auth/refresh' ||
      cleanPath === '/api/bootstrap';
    if (!allowedWhileMustChange) {
      res.status(403).json({
        error: 'Geçici şifre ile giriş yaptınız. Devam etmek için önce yeni şifrenizi belirlemelisiniz.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
      return;
    }
  }
  user.lastActiveAt = new Date().toISOString();
  req.user = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'admin') {
      res.status(403).json({ error: 'Bu alana yalnızca yetkili yöneticiler erişebilir.' });
      return;
    }
    next();
  });
}

function requireSeller(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'seller') {
      res.status(403).json({ error: 'Bu alana yalnızca yetkili satıcı hesapları erişebilir.' });
      return;
    }
    next();
  });
}

function parseIdempotencyKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(trimmed)) return null;
  return trimmed;
}

const MAX_SELLERS = 3;
const MAX_TRANSFER_AMOUNT = 100000;
const ALLOWED_WITHDRAWAL_SET = new Set<number>(WITHDRAWAL_LIMITS);

function getPaymentGatewayStatus(): PaymentGatewayStatus {
  const provider = (process.env.PAYMENT_GATEWAY_PROVIDER ?? '').trim();
  const checkoutBase = (process.env.PAYMENT_GATEWAY_CHECKOUT_URL ?? '').trim();
  const webhookSecret = (process.env.PAYMENT_WEBHOOK_SECRET ?? '').trim();
  const checkoutConfigured = Boolean(
    checkoutBase &&
      validateHostedCheckoutUrl(checkoutBase, {
        id: 'probe',
        orderCode: 'ORD-00000000',
        amount: MIN_DEPOSIT_ORDER_AMOUNT,
        currency: 'TRY',
      })
  );
  const webhookConfigured = webhookSecret.length >= 16;
  return {
    configured: checkoutConfigured && webhookConfigured,
    provider: provider || 'Yapılandırılmadı',
    webhookConfigured,
    checkoutConfigured,
    minAmount: MIN_DEPOSIT_ORDER_AMOUNT,
    maxAmount: MAX_DEPOSIT_ORDER_AMOUNT,
  };
}

function expireStaleDepositOrders(orders: DepositOrder[], nowMs = Date.now()): boolean {
  let changed = false;
  const nowIso = new Date(nowMs).toISOString();
  for (const order of orders) {
    if (order.status === 'pending_payment' && new Date(order.expiresAt).getTime() <= nowMs) {
      order.status = 'expired';
      order.failureReason = order.failureReason || 'Ödeme süresi doldu. Hesabınıza TL eklenmedi.';
      order.updatedAt = nowIso;
      changed = true;
    }
  }
  return changed;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function getAdminSetupState(): AdminSetupState {
  const db = loadDb();
  const envPasscodeConfigured = getEnvAdminPasscode().length > 0;
  const adminClaimed = Boolean(db.adminCredential);
  return {
    envPasscodeConfigured,
    adminClaimed,
    requiresBootstrap: !envPasscodeConfigured && !adminClaimed,
  };
}

const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

// -------------------- Public Config & Game Catalog --------------------

function getRequestIpHash(req: Request): string | null {
  const fwd = req.headers['x-forwarded-for'];
  const first = typeof fwd === 'string' ? fwd.split(',')[0]?.trim() : '';
  const raw = first || req.ip || req.socket.remoteAddress || '';
  return hashSignal(raw);
}

function getConsentedDeviceHash(rawDeviceId: unknown): string | null {
  if (typeof rawDeviceId !== 'string') return null;
  const clean = rawDeviceId.trim();
  // Only accept random UUID / alphanumeric tokens explicitly created by client with consent
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(clean)) return null;
  return hashSignal(`dev:${clean}`);
}

app.get('/api/health', async (_req, res) => {
  const db = loadDb();
  const envInfo = getPostgresEnvInfo();
  if (envInfo.configured && (!isPostgresConnected() || !isPostgresHydrated())) {
    try {
      await ensurePostgresHydrated(db);
    } catch {
      // status object below reports the honest error
    }
  }
  const dbStatus = getDatabaseStatus();
  const emailStatus = getEmailStatus();
  const storageMode = getStorageMode();
  const isProd = isProductionRuntime();
  const sessionSecretPersistent = isSessionSecretPersistent();
  const hasEnvAdmin = getEnvAdminPasscode().length > 0;
  const ok = !isProd || dbStatus.connected;

  res.status(ok ? 200 : 503).json({
    ok,
    storageMode,
    hasSessionSecret: sessionSecretPersistent,
    hasEnvAdmin,
    dbStatus,
    emailStatus,
    sessionSecretPersistent,
    envDiagnostics: {
      databaseUrlPresent: envInfo.configured,
      databaseUrlSource: envInfo.source,
      sessionSecretPresent: sessionSecretPersistent,
      schemeValid: envInfo.schemeValid,
      sslEnabled: envInfo.sslEnabled,
      host: envInfo.host,
      port: envInfo.port,
      parseError: envInfo.parseError ?? null,
      vercelRuntime: isVercelRuntime(),
      nodeEnv: process.env.NODE_ENV ?? 'development',
      hydrated: isPostgresHydrated(),
      loadedUsersCount: db.users.length,
      adminClaimed: Boolean(db.adminCredential),
    },
  });
});

app.get('/api/bootstrap', async (req, res) => {
  const db = loadDb();
  const { token } = extractSessionToken(req);
  let user = null;
  let refreshedToken: string | null = null;
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const revokedInDb = isPostgresConnected() && payload.jti ? await isSessionRevokedInPostgres(payload.jti) : false;
      if (revokedInDb) {
        clearSessionCookie(res, req);
      } else {
        let found = db.users.find((u) => u.id === payload.sub);
        if (!found && isPostgresConnected()) {
          const fetched = await findUserInPostgresById(payload.sub);
          if (fetched) {
            db.users.push(fetched);
            found = fetched;
          }
        }
        if (found && found.status === 'active') {
          found.lastActiveAt = new Date().toISOString();
          user = toPublicUser(found);
          // Rolling session refresh if token is older than 1 day
          if (Date.now() - payload.iat > 24 * 60 * 60 * 1000) {
            refreshedToken = signSessionToken(found);
            if (isPostgresConnected()) {
              const parsedRefresh = verifySessionToken(refreshedToken);
              if (parsedRefresh?.jti) {
                await syncSessionToPostgres(parsedRefresh.jti, found.id, parsedRefresh.exp);
              }
            }
            setSessionCookie(res, refreshedToken, req);
          }
        }
      }
    } else {
      clearSessionCookie(res, req);
    }
  }
  res.json({
    settings: resolvePublicSettings(db.settings),
    gameStatuses: user ? db.gameStatuses : {},
    adminSetup: getAdminSetupState(),
    smsStatus: getSmsStatus(),
    emailStatus: getEmailStatus(),
    googleAuth: getGoogleAuthStatus(),
    dbStatus: getDatabaseStatus(),
    sessionSecretPersistent: isSessionSecretPersistent(),
    token: refreshedToken,
    user,
  });
});

app.get('/api/games/statuses', requireAuth, (_req, res) => {
  const db = loadDb();
  res.json({ gameStatuses: db.gameStatuses, settings: resolvePublicSettings(db.settings) });
});

const APP_BOOT_BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.APP_BUILD_ID ||
  `build-${Math.floor(Date.now() / 1000)}`;

app.get('/api/app-version', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const rawMinCode = Number(process.env.MIN_NATIVE_ANDROID_VERSION_CODE);
  const minNativeVersionCode =
    Number.isFinite(rawMinCode) && rawMinCode > 0 ? Math.floor(rawMinCode) : null;
  const rawClientCode = Number(req.query.versionCode);
  const clientVersionCode =
    Number.isFinite(rawClientCode) && rawClientCode > 0 ? Math.floor(rawClientCode) : null;

  res.json({
    version: process.env.npm_package_version || '1.0.0',
    buildId: APP_BOOT_BUILD_ID,
    webUpdateMode: 'webview_live',
    minNativeVersionCode,
    requiresNativeUpdate:
      clientVersionCode !== null && minNativeVersionCode !== null
        ? clientVersionCode < minNativeVersionCode
        : false,
    serverTime: new Date().toISOString(),
  });
});

// -------------------- Auth Routes --------------------

app.get('/api/auth/sms-status', (_req, res) => {
  res.json(getSmsStatus());
});

app.get('/api/auth/email-status', (_req, res) => {
  res.json(getEmailStatus());
});

app.get('/api/auth/google-status', (_req, res) => {
  res.json(getGoogleAuthStatus());
});

// Legacy direct register endpoint enforces email verification policy honestly
app.post('/api/auth/register', rateLimit('register', 20, 15 * 60 * 1000), async (_req, res) => {
  const emailStatus = getEmailStatus();
  if (!emailStatus.configured) {
    res.status(503).json({
      error:
        emailStatus.missingMessage ??
        'Ücretsiz e-posta doğrulama servisi henüz yapılandırılmadığı için yeni üyelik açılamıyor. EMAIL_PROVIDER, API anahtarı ve EMAIL_FROM ayarlayın.',
      code: 'EMAIL_NOT_CONFIGURED',
    });
    return;
  }
  res.status(400).json({
    error: 'Üyelik oluşturmak için önce e-posta doğrulama kodu alın ve 6 haneli kodu onaylayın.',
    code: 'EMAIL_VERIFICATION_REQUIRED',
  });
});

// Email OTP Step 1: Send real 6-digit verification code for registration or password reset
app.post('/api/auth/email/send-code', rateLimit('email-otp', 12, 15 * 60 * 1000), async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const purposeRaw = typeof req.body?.purpose === 'string' ? req.body.purpose.trim() : 'register';
  const purpose: EmailOtpPurpose = purposeRaw === 'password_reset' ? 'password_reset' : 'register';

  if (!isValidEmail(rawEmail)) {
    res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
    return;
  }
  const emailLower = rawEmail.toLowerCase();
  const db = loadDb();

  if (purpose === 'register' && db.users.some((u) => u.emailLower === emailLower)) {
    res.status(409).json({ error: 'Bu e-posta adresi zaten başka bir hesapta kayıtlı.' });
    return;
  }

  const emailStatus = getEmailStatus();
  if (!emailStatus.configured) {
    res.status(503).json({
      error:
        emailStatus.missingMessage ??
        'Ücretsiz e-posta doğrulama servisi yapılandırılmadığı için doğrulama kodu gönderilemiyor.',
      code: 'EMAIL_NOT_CONFIGURED',
    });
    return;
  }

  const nowMs = Date.now();
  const ipHash = getRequestIpHash(req);
  const matchingCodes = Object.values(db.emailCodes).filter(
    (c) => c.emailLower === emailLower && c.purpose === purpose
  );
  const inCooldown = matchingCodes.find(
    (c) => nowMs - new Date(c.createdAt).getTime() < EMAIL_OTP_COOLDOWN_MS
  );
  if (inCooldown) {
    const waitSec = Math.max(
      1,
      Math.ceil((EMAIL_OTP_COOLDOWN_MS - (nowMs - new Date(inCooldown.createdAt).getTime())) / 1000)
    );
    res.status(429).json({ error: `Yeni kod istemeden önce ${waitSec} saniye bekleyin.` });
    return;
  }
  const sentLastHour = matchingCodes.filter(
    (c) => nowMs - new Date(c.createdAt).getTime() < EMAIL_OTP_WINDOW_MS
  ).length;
  if (sentLastHour >= EMAIL_OTP_MAX_PER_HOUR) {
    res.status(429).json({ error: 'Bu e-posta için saatlik kod limiti doldu. Daha sonra tekrar deneyin.' });
    return;
  }

  // For password_reset, avoid disclosing whether an account exists while only sending if it does
  const existingUser = db.users.find((u) => u.emailLower === emailLower);
  if (purpose === 'password_reset' && !existingUser) {
    res.json({
      challengeId: '',
      provider: emailStatus.provider,
      expiresInSec: Math.round(EMAIL_OTP_TTL_MS / 1000),
      message: 'Eğer bu e-posta adresine kayıtlı bir hesap varsa 6 haneli sıfırlama kodu gönderildi.',
    });
    return;
  }

  const code = generateSixDigitCode();
  const { hash, salt } = hashEmailOtp(code);

  try {
    const sent = await sendEmailOtp(rawEmail, code, purpose);
    const challengeId = newId('ec');
    const record = {
      id: challengeId,
      userId: existingUser?.id ?? null,
      emailLower,
      codeHash: hash,
      codeSalt: salt,
      purpose,
      attempts: 0,
      maxAttempts: EMAIL_OTP_MAX_ATTEMPTS,
      used: false,
      ipHash,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + EMAIL_OTP_TTL_MS).toISOString(),
    };

    await withDbWrite((d) => {
      d.emailCodes[challengeId] = record;
    });
    if (isPostgresConnected()) {
      const codeSaved = await syncEmailCodeToPostgres(record);
      if (!codeSaved) {
        res.status(500).json({ error: 'Doğrulama kodu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
        return;
      }
    }

    res.json({
      challengeId,
      provider: sent.provider,
      expiresInSec: Math.round(EMAIL_OTP_TTL_MS / 1000),
      message:
        purpose === 'password_reset'
          ? `${rawEmail} adresine şifre sıfırlama kodu gönderildi.`
          : `${rawEmail} adresine 6 haneli doğrulama kodu gönderildi.`,
    });
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      res.status(503).json({ error: err.message, code: 'EMAIL_NOT_CONFIGURED' });
      return;
    }
    if (err instanceof EmailDeliveryError) {
      res.status(502).json({ error: err.message });
      return;
    }
    res.status(502).json({ error: err instanceof Error ? err.message : 'E-posta gönderimi başarısız oldu.' });
  }
});

// Email OTP Step 2: Verify 6-digit code, evaluate privacy-safe risk, create active user + atomic 50 TL bonus
app.post('/api/auth/email/verify-register', rateLimit('email-verify', 20, 15 * 60 * 1000), async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const rawDeviceId = req.body?.deviceId;
  const consentDeviceId = Boolean(req.body?.consentDeviceId);
  const rawReferralCode = normalizeReferralCode(req.body?.referralCode);
  const avatarUrl = sanitizeAvatar(req.body?.avatarUrl);

  if (!challengeId || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Geçerli bir 6 haneli doğrulama kodu girin.' });
    return;
  }
  if (!isValidUsername(rawUsername)) {
    res.status(400).json({ error: 'Kullanıcı adı 3-24 karakter olmalı ve yalnızca harf, rakam veya alt çizgi içermelidir.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
    return;
  }
  let phoneE164: string | null = null;
  if (rawPhone) {
    phoneE164 = normalizePhoneE164(rawPhone);
    if (!phoneE164) {
      res.status(400).json({ error: 'Geçerli bir telefon numarası girin (ör. 05XX XXX XX XX).' });
      return;
    }
  }

  const ipHash = getRequestIpHash(req);
  const deviceIdHash = consentDeviceId ? getConsentedDeviceHash(rawDeviceId) : null;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  try {
    const result = await withDbWrite((db) => {
      const challenge = db.emailCodes[challengeId];
      if (!challenge || challenge.purpose !== 'register' || challenge.used) {
        return { error: 'Doğrulama kodu geçersiz veya daha önce kullanılmış.' as const, status: 400 };
      }
      if (new Date(challenge.expiresAt).getTime() < nowMs) {
        return { error: 'Doğrulama kodunun süresi dolmuş. Yeni kod isteyin.' as const, status: 400 };
      }
      if (challenge.attempts >= challenge.maxAttempts) {
        return { error: 'Çok fazla hatalı deneme yapıldı. Yeni doğrulama kodu isteyin.' as const, status: 429 };
      }
      if (!verifyEmailOtpHash(code, challenge.codeHash, challenge.codeSalt)) {
        challenge.attempts += 1;
        return { error: 'E-posta doğrulama kodu hatalı.' as const, status: 400 };
      }

      const usernameLower = rawUsername.toLowerCase();
      const conflict = checkRegistrationConflicts(db.users, {
        usernameLower,
        emailLower: challenge.emailLower,
        phoneE164,
      });
      if (!conflict.ok) {
        return { error: conflict.error ?? 'Bu bilgilerle zaten kayıtlı bir hesap var.' as const, status: 409 };
      }

      // Privacy-safe multi-account risk analysis (shared Wi-Fi/IP alone NEVER bans!)
      const risk = evaluateSignupRisk({
        deviceIdHash,
        ipHash,
        emailLower: challenge.emailLower,
        nowMs,
        existingUsers: db.users,
      });

      const initialStatus: AccountStatus = risk.requiresTemporaryReview ? 'under_review' : 'active';
      const restrictionReason = risk.requiresTemporaryReview
        ? 'Otomatik güvenlik kontrolünde olağan dışı kayıt yoğunluğu tespit edildi. Hesabınız geçici incelemeye alındı; itiraz oluşturabilirsiniz.'
        : null;

      challenge.used = true;
      const { hash, salt } = hashPassword(rawPassword);
      const userId = newId('usr');
      const user: StoredUser = {
        id: userId,
        username: rawUsername,
        usernameLower,
        email: challenge.emailLower,
        emailLower: challenge.emailLower,
        emailVerified: true,
        phone: phoneE164 ? maskPhoneE164(phoneE164) : null,
        phoneE164,
        phoneVerified: false, // NEVER fake phone verification
        passwordHash: hash,
        passwordSalt: salt,
        passwordResetAt: null,
        avatarUrl,
        role: 'user',
        status: initialStatus,
        reviewStatus: risk.requiresTemporaryReview ? 'under_review' : 'clear',
        riskScore: risk.score,
        riskLevel: risk.level,
        riskReasons: risk.reasons,
        restrictionReason,
        deviceIdHash,
        signupIpHash: ipHash,
        welcomeBonusGranted: false,
        welcomeBonusTxId: null,
        chips: 0,
        withdrawableBalance: 0,
        payoutProfile: null,
        referralCode: generateReferralCode(userId),
        referredByUserId: null,
        referralCount: 0,
        referralEarnedChips: 0,
        favorites: [],
        createdAt: nowIso,
        lastActiveAt: nowIso,
        lastDailyBonusAt: null,
        totalSpins: 0,
        totalWon: 0,
        totalWagered: 0,
        biggestWin: 0,
      };
      db.users.push(user);

      // Save risk signals
      const savedSignals: RiskSignal[] = [];
      for (const sig of risk.signals) {
        const rec: RiskSignal = {
          id: newId('rs'),
          userId: user.id,
          signalType: sig.signalType,
          severity: sig.severity,
          scoreDelta: sig.scoreDelta,
          detail: sig.detail,
          createdAt: nowIso,
        };
        db.riskSignals.push(rec);
        savedSignals.push(rec);
      }

      // Atomic single-use welcome bonus ONLY when email is verified AND account is active
      let bonusGrant: WelcomeBonusGrant | null = null;
      let bonusTx: ChipTransaction | null = null;
      const welcomeAmount = Math.max(0, Math.round(db.settings.welcomeChips));
      const bonusCheck = checkWelcomeBonusEligibility({
        userId: user.id,
        emailLower: user.emailLower,
        emailVerified: Boolean(user.emailVerified),
        phoneE164: user.phoneE164 ?? null,
        phoneVerified: Boolean(user.phoneVerified),
        status: user.status,
        userAlreadyGranted: false,
        existingGrants: db.welcomeBonusGrants,
      });
      if (welcomeAmount > 0 && bonusCheck.eligible) {
        const txId = `wb_${crypto.randomBytes(8).toString('hex')}`;
        bonusGrant = {
          id: newId('wbg'),
          userId: user.id,
          username: user.username,
          verifiedEmailLower: user.emailLower,
          verifiedPhoneE164: user.phoneVerified ? user.phoneE164 ?? null : null,
          amount: welcomeAmount,
          txId,
          grantedAt: nowIso,
        };
        db.welcomeBonusGrants.push(bonusGrant);
        user.chips += welcomeAmount;
        user.welcomeBonusGranted = true;
        user.welcomeBonusTxId = txId;
        bonusTx = {
          id: txId,
          userId: user.id,
          type: 'welcome',
          amount: welcomeAmount,
          balanceAfter: user.chips,
          description: `E-posta doğrulamalı hoş geldin bonusu (+${welcomeAmount.toLocaleString('tr-TR')} TL)`,
          createdAt: nowIso,
        };
        db.transactions.push(bonusTx);
      }

      // Automatic referral reward for valid verified invite (atomic, once per unique invitee)
      let referrerUser: StoredUser | null = null;
      let referralTx: ChipTransaction | null = null;
      if (rawReferralCode) {
        const candidateReferrer = db.users.find(
          (u) => u.referralCode && u.referralCode.toUpperCase() === rawReferralCode
        ) ?? null;
        const refCheck = checkReferralEligibility({
          newUserId: user.id,
          newUserStatus: user.status,
          referrer: candidateReferrer,
          existingRewards: db.referralRewards,
          rewardAmount: DEFAULT_REFERRAL_REWARD_CHIPS,
        });
        if (candidateReferrer && refCheck.eligible && refCheck.amount > 0) {
          user.referredByUserId = candidateReferrer.id;
          candidateReferrer.chips += refCheck.amount;
          candidateReferrer.referralCount = (candidateReferrer.referralCount ?? 0) + 1;
          candidateReferrer.referralEarnedChips = (candidateReferrer.referralEarnedChips ?? 0) + refCheck.amount;
          const refTxId = newId('tx');
          const refRecord: ReferralRewardRecord = {
            id: newId('ref'),
            referrerUserId: candidateReferrer.id,
            referrerUsername: candidateReferrer.username,
            inviteeUserId: user.id,
            inviteeUsername: user.username,
            referralCode: candidateReferrer.referralCode ?? rawReferralCode,
            amount: refCheck.amount,
            txId: refTxId,
            createdAt: nowIso,
          };
          db.referralRewards.push(refRecord);
          referralTx = {
            id: refTxId,
            userId: candidateReferrer.id,
            type: 'referral_bonus',
            amount: refCheck.amount,
            balanceAfter: candidateReferrer.chips,
            description: `Davet ödülü: ${user.username} katıldı (+${refCheck.amount} TL)`,
            createdAt: nowIso,
          };
          db.transactions.push(referralTx);
          referrerUser = candidateReferrer;
        }
      }

      const token = user.status === 'active' ? signSessionToken(user) : null;
      return { user, token, challenge, savedSignals, bonusGrant, bonusTx, referrerUser, referralTx };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    if (isPostgresConnected()) {
      const userSaved = await syncUserToPostgres(result.user);
      const codeSaved = await syncEmailCodeToPostgres(result.challenge);
      if (!userSaved || !codeSaved) {
        res.status(500).json({ error: 'Hesap veritabanına kaydedilemedi. Kayıt tamamlanmadı.' });
        return;
      }
      for (const sig of result.savedSignals) {
        await syncRiskSignalToPostgres(sig);
      }
      if (result.bonusGrant) {
        await atomicWelcomeBonusInPostgres(result.bonusGrant);
      }
      if (result.bonusTx) {
        await syncTransactionToPostgres(result.bonusTx);
      }
      if (result.referrerUser) {
        await syncUserToPostgres(result.referrerUser);
      }
      if (result.referralTx) {
        await syncTransactionToPostgres(result.referralTx);
      }
    }

    if (result.user.status === 'under_review') {
      res.status(201).json({
        user: toPublicUser(result.user),
        token: null,
        underReview: true,
        restrictionReason: result.user.restrictionReason,
        message: result.user.restrictionReason,
      });
      return;
    }

    if (result.token) {
      const parsed = verifySessionToken(result.token);
      if (parsed?.jti && isPostgresConnected()) {
        await syncSessionToPostgres(parsed.jti, result.user.id, parsed.exp);
      }
      setSessionCookie(res, result.token, req);
    }
    res.status(201).json({
      token: result.token,
      user: toPublicUser(result.user),
      welcomeBonusGranted: Boolean(result.bonusGrant),
    });
  } catch {
    res.status(500).json({ error: 'Kayıt işlemi sırasında veritabanı hatası oluştu. Hesap oluşturulmadı.' });
  }
});

// Password Reset Confirm: verifies 6-digit reset OTP, updates password hash, invalidates all old sessions
app.post('/api/auth/password-reset/confirm', rateLimit('pw-reset', 15, 15 * 60 * 1000), async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!isValidEmail(rawEmail) || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'E-posta adresi ve 6 haneli doğrulama kodu gereklidir.' });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 100) {
    res.status(400).json({ error: 'Yeni şifre en az 6 karakter olmalıdır.' });
    return;
  }

  const emailLower = rawEmail.toLowerCase();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const result = await withDbWrite((db) => {
    const candidates = Object.values(db.emailCodes)
      .filter((c) => c.emailLower === emailLower && c.purpose === 'password_reset' && !c.used)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const challenge = candidates[0];
    if (!challenge) {
      return { error: 'Geçerli bir şifre sıfırlama kodu bulunamadı.' as const, status: 400 };
    }
    if (new Date(challenge.expiresAt).getTime() < nowMs) {
      return { error: 'Kodun süresi dolmuş. Lütfen yeni kod isteyin.' as const, status: 400 };
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      return { error: 'Çok fazla hatalı deneme yapıldı. Yeni kod isteyin.' as const, status: 429 };
    }
    if (!verifyEmailOtpHash(code, challenge.codeHash, challenge.codeSalt)) {
      challenge.attempts += 1;
      return { error: 'Doğrulama kodu hatalı.' as const, status: 400 };
    }
    const user = db.users.find((u) => u.emailLower === emailLower);
    if (!user) {
      return { error: 'Hesap bulunamadı.' as const, status: 404 };
    }

    challenge.used = true;
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.passwordResetAt = nowIso; // Immediately invalidates all previously signed tokens!
    user.lastActiveAt = nowIso;

    const sig: RiskSignal = {
      id: newId('rs'),
      userId: user.id,
      signalType: 'password_reset',
      severity: 'info',
      scoreDelta: 0,
      detail: 'Şifre e-posta doğrulama koduyla sıfırlandı ve önceki oturumlar iptal edildi.',
      createdAt: nowIso,
    };
    db.riskSignals.push(sig);
    return { user, challenge, sig };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }

  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(result.user);
    if (!userSaved) {
      res.status(500).json({ error: 'Şifre değişikliği veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await syncEmailCodeToPostgres(result.challenge);
    await syncRiskSignalToPostgres(result.sig);
  }
  clearSessionCookie(res, req);
  res.json({
    ok: true,
    message: 'Şifreniz güncellendi ve eski oturumlar güvenlik amacıyla sonlandırıldı. Yeni şifrenizle giriş yapabilirsiniz.',
  });
});

// Phone SMS OTP Step 1: send real verification SMS (returns honest 503 if SMS provider env vars are unset)
app.post('/api/auth/phone/send-otp', rateLimit('sms-otp', 8, 15 * 60 * 1000), async (req, res) => {
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const phoneE164 = normalizePhoneE164(rawPhone);
  if (!phoneE164) {
    res.status(400).json({ error: 'Geçerli bir telefon numarası girin (ör. 0555 123 45 67).' });
    return;
  }

  const db = loadDb();
  if (db.users.some((u) => u.phoneE164 === phoneE164)) {
    res.status(409).json({ error: 'Bu telefon numarası ile zaten kayıtlı bir hesap bulunuyor.' });
    return;
  }

  // Honest check: never pretend SMS was sent if provider isn't configured
  const smsStatus = getSmsStatus();
  if (!smsStatus.configured) {
    res.status(503).json({
      error: smsStatus.missingMessage || 'SMS servisi henüz yapılandırılmadığı için telefona doğrulama kodu gönderilemiyor.',
      code: 'SMS_NOT_CONFIGURED',
    });
    return;
  }

  // 60-second resend cooldown per phone number
  const nowMs = Date.now();
  const recent = Object.values(db.otpChallenges).find(
    (c) => c.phoneE164 === phoneE164 && !c.used && nowMs - new Date(c.createdAt).getTime() < 60 * 1000
  );
  if (recent) {
    res.status(429).json({ error: 'Yeni kod istemeden önce lütfen 60 saniye bekleyin.' });
    return;
  }

  const code = generateOtpCode();
  const { hash, salt } = hashOtpCode(code);

  try {
    const sent = await sendVerificationSms(phoneE164, code);
    const challengeId = newId('otp');
    await withDbWrite((d) => {
      d.otpChallenges[challengeId] = {
        id: challengeId,
        phoneE164,
        codeHash: hash,
        codeSalt: salt,
        attempts: 0,
        used: false,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + 5 * 60 * 1000).toISOString(),
      };
    });

    res.json({
      challengeId,
      maskedPhone: maskPhoneE164(phoneE164),
      provider: sent.provider,
      expiresInSec: 300,
      message: `${maskPhoneE164(phoneE164)} numarasına SMS doğrulama kodu gönderildi.`,
    });
  } catch (err) {
    if (err instanceof SmsNotConfiguredError) {
      res.status(503).json({ error: err.message, code: 'SMS_NOT_CONFIGURED' });
      return;
    }
    res.status(502).json({ error: err instanceof Error ? err.message : 'SMS gönderimi başarısız oldu.' });
  }
});

// Phone SMS OTP Step 2: verify code and create verified persistent user account
app.post('/api/auth/phone/verify-register', rateLimit('sms-verify', 15, 15 * 60 * 1000), async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const rawReferralCode = normalizeReferralCode(req.body?.referralCode);
  const avatarUrl = sanitizeAvatar(req.body?.avatarUrl);

  if (!challengeId || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Geçerli bir 6 haneli SMS doğrulama kodu girin.' });
    return;
  }
  if (!isValidUsername(rawUsername)) {
    res.status(400).json({ error: 'Kullanıcı adı 3-24 karakter olmalı ve yalnızca harf, rakam veya alt çizgi içermelidir.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
    return;
  }
  if (rawEmail && !isValidEmail(rawEmail)) {
    res.status(400).json({ error: 'Geçerli bir e-posta adresi girin veya boş bırakın.' });
    return;
  }

  try {
    const result = await withDbWrite((db) => {
      const challenge = db.otpChallenges[challengeId];
      if (!challenge || challenge.used) {
        return { error: 'Doğrulama kodu geçersiz veya daha önce kullanılmış.' as const, status: 400 };
      }
      if (new Date(challenge.expiresAt).getTime() < Date.now()) {
        return { error: 'Doğrulama kodunun süresi dolmuş. Yeni kod isteyin.' as const, status: 400 };
      }
      if (challenge.attempts >= 5) {
        return { error: 'Çok fazla hatalı deneme yapıldı. Yeni SMS kodu isteyin.' as const, status: 429 };
      }
      if (!verifyOtpCode(code, challenge.codeHash, challenge.codeSalt)) {
        challenge.attempts += 1;
        return { error: 'SMS doğrulama kodu hatalı.' as const, status: 400 };
      }

      const usernameLower = rawUsername.toLowerCase();
      const syntheticEmail = rawEmail || `${challenge.phoneE164.replace(/\+/g, '')}@phone.baronbet.local`;
      const emailLower = syntheticEmail.toLowerCase();
      const conflict = checkRegistrationConflicts(db.users, {
        usernameLower,
        emailLower,
        phoneE164: challenge.phoneE164,
      });
      if (!conflict.ok) {
        return { error: conflict.error ?? 'Bu bilgilerle zaten kayıtlı bir hesap var.' as const, status: 409 };
      }

      challenge.used = true;
      const now = new Date().toISOString();
      const { hash, salt } = hashPassword(rawPassword);
      const welcomeAmount = Math.max(0, Math.round(db.settings.welcomeChips));
      const phoneUserId = newId('usr');
      const user: StoredUser = {
        id: phoneUserId,
        username: rawUsername,
        usernameLower,
        email: rawEmail || maskPhoneE164(challenge.phoneE164),
        emailLower,
        phone: maskPhoneE164(challenge.phoneE164),
        phoneE164: challenge.phoneE164,
        phoneVerified: true,
        passwordHash: hash,
        passwordSalt: salt,
        avatarUrl,
        role: 'user',
        status: 'active',
        chips: welcomeAmount,
        withdrawableBalance: 0,
        payoutProfile: null,
        referralCode: generateReferralCode(phoneUserId),
        referredByUserId: null,
        referralCount: 0,
        referralEarnedChips: 0,
        favorites: [],
        createdAt: now,
        lastActiveAt: now,
        lastDailyBonusAt: null,
        totalSpins: 0,
        totalWon: 0,
        totalWagered: 0,
        biggestWin: 0,
      };
      db.users.push(user);

      db.transactions.push({
        id: newId('tx'),
        userId: user.id,
        type: 'welcome',
        amount: welcomeAmount,
        balanceAfter: user.chips,
        description: `Telefon doğrulamalı yeni üye bonusu (+${welcomeAmount.toLocaleString('tr-TR')} TL)`,
        createdAt: now,
      });

      let referrerUser: StoredUser | null = null;
      let referralTx: ChipTransaction | null = null;
      if (rawReferralCode) {
        const candidateReferrer = db.users.find(
          (u) => u.referralCode && u.referralCode.toUpperCase() === rawReferralCode
        ) ?? null;
        const refCheck = checkReferralEligibility({
          newUserId: user.id,
          newUserStatus: user.status,
          referrer: candidateReferrer,
          existingRewards: db.referralRewards,
          rewardAmount: DEFAULT_REFERRAL_REWARD_CHIPS,
        });
        if (candidateReferrer && refCheck.eligible && refCheck.amount > 0) {
          user.referredByUserId = candidateReferrer.id;
          candidateReferrer.chips += refCheck.amount;
          candidateReferrer.referralCount = (candidateReferrer.referralCount ?? 0) + 1;
          candidateReferrer.referralEarnedChips = (candidateReferrer.referralEarnedChips ?? 0) + refCheck.amount;
          const refTxId = newId('tx');
          db.referralRewards.push({
            id: newId('ref'),
            referrerUserId: candidateReferrer.id,
            referrerUsername: candidateReferrer.username,
            inviteeUserId: user.id,
            inviteeUsername: user.username,
            referralCode: candidateReferrer.referralCode ?? rawReferralCode,
            amount: refCheck.amount,
            txId: refTxId,
            createdAt: now,
          });
          referralTx = {
            id: refTxId,
            userId: candidateReferrer.id,
            type: 'referral_bonus',
            amount: refCheck.amount,
            balanceAfter: candidateReferrer.chips,
            description: `Davet ödülü: ${user.username} katıldı (+${refCheck.amount} TL)`,
            createdAt: now,
          };
          db.transactions.push(referralTx);
          referrerUser = candidateReferrer;
        }
      }

      return { user, token: signSessionToken(user), referrerUser, referralTx };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    if (isPostgresConnected()) {
      await syncUserToPostgres(result.user);
      if (result.referrerUser) await syncUserToPostgres(result.referrerUser);
      if (result.referralTx) await syncTransactionToPostgres(result.referralTx);
      const parsed = verifySessionToken(result.token);
      if (parsed?.jti) await syncSessionToPostgres(parsed.jti, result.user.id, parsed.exp);
    }
    setSessionCookie(res, result.token, req);
    res.status(201).json({
      token: result.token,
      user: toPublicUser(result.user),
    });
  } catch {
    res.status(500).json({ error: 'Kayıt işlemi sırasında veritabanı hatası oluştu.' });
  }
});

// Direct Phone Registration (NO SMS code, NO Email required)
app.post('/api/auth/register-phone', rateLimit('register-phone', 20, 15 * 60 * 1000), async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawPasswordConfirm =
    typeof req.body?.passwordConfirm === 'string' ? req.body.passwordConfirm : '';
  const rawReferralCode = normalizeReferralCode(req.body?.referralCode);
  const avatarUrl = sanitizeAvatar(req.body?.avatarUrl);

  const phoneE164 = normalizePhoneE164(rawPhone);
  if (!phoneE164) {
    res.status(400).json({ error: 'Geçerli bir telefon numarası girin (ör. 05XX XXX XX XX).' });
    return;
  }
  if (!isValidUsername(rawUsername)) {
    res.status(400).json({
      error: 'Kullanıcı adı 3-24 karakter olmalı ve yalnızca harf, rakam veya alt çizgi içermelidir.',
    });
    return;
  }
  const pwCheck = validatePasswordStrength(rawPassword);
  if (!pwCheck.ok) {
    res.status(400).json({ error: pwCheck.error ?? 'Geçersiz şifre.' });
    return;
  }
  if (rawPassword !== rawPasswordConfirm) {
    res.status(400).json({ error: 'Şifre ve şifre tekrarı birbiriyle eşleşmiyor.' });
    return;
  }

  try {
    const result = await withDbWrite((db) => {
      const usernameLower = rawUsername.toLowerCase();
      if (db.users.some((u) => u.phoneE164 === phoneE164)) {
        return {
          error: 'Bu telefon numarası zaten başka bir hesapta kayıtlı.' as const,
          code: 'PHONE_ALREADY_EXISTS' as const,
          status: 409,
        };
      }
      if (db.users.some((u) => u.usernameLower === usernameLower)) {
        return {
          error: 'Bu kullanıcı adı zaten kullanılıyor.' as const,
          code: 'USERNAME_ALREADY_EXISTS' as const,
          status: 409,
        };
      }
      const syntheticEmail = `${phoneE164.replace(/\+/g, '')}@phone.royalora.local`;
      const emailLower = syntheticEmail.toLowerCase();

      const conflict = checkRegistrationConflicts(db.users, {
        usernameLower,
        emailLower,
        phoneE164,
      });
      if (!conflict.ok) {
        return { error: conflict.error ?? 'Bu bilgilerle zaten kayıtlı bir hesap var.' as const, status: 409 };
      }

      const now = new Date().toISOString();
      const { hash, salt } = hashPassword(rawPassword);
      const welcomeAmount = Math.max(0, Math.round(db.settings.welcomeChips));
      const newUserId = newId('usr');
      const user: StoredUser = {
        id: newUserId,
        username: rawUsername,
        usernameLower,
        email: '',
        emailLower,
        emailVerified: false,
        phone: maskPhoneE164(phoneE164),
        phoneE164,
        phoneVerified: false, // SMS verification is disabled; NEVER mark phone ownership verified!
        googleId: null,
        authProvider: 'local',
        passwordHash: hash,
        passwordSalt: salt,
        tempPasswordHash: null,
        tempPasswordSalt: null,
        tempPasswordExpiresAt: null,
        tempPasswordUsed: false,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastPasswordChangedAt: now,
        avatarUrl,
        role: 'user',
        status: 'active',
        chips: welcomeAmount,
        withdrawableBalance: 0,
        welcomeBonusGranted: false,
        welcomeBonusTxId: null,
        payoutProfile: null,
        referralCode: generateReferralCode(newUserId),
        referredByUserId: null,
        referralCount: 0,
        referralEarnedChips: 0,
        favorites: [],
        createdAt: now,
        lastActiveAt: now,
        lastDailyBonusAt: null,
        totalSpins: 0,
        totalWon: 0,
        totalWagered: 0,
        biggestWin: 0,
      };
      db.users.push(user);

      const grantWelcome =
        welcomeAmount > 0 && shouldGrantOneTimeWelcomeBonus(user, db.transactions);
      const welcomeTx: ChipTransaction | null = grantWelcome
        ? {
            id: newId('tx'),
            userId: user.id,
            type: 'welcome',
            amount: welcomeAmount,
            balanceAfter: user.chips,
            description: `Yeni üye hoş geldin bonusu (+${welcomeAmount.toLocaleString('tr-TR')} çip)`,
            createdAt: now,
          }
        : null;
      if (welcomeTx) {
        user.welcomeBonusGranted = true;
        user.welcomeBonusTxId = welcomeTx.id;
        db.transactions.push(welcomeTx);
      } else {
        user.chips = 0;
      }

      let referrerUser: StoredUser | null = null;
      let referralTx: ChipTransaction | null = null;
      if (rawReferralCode) {
        const candidateReferrer =
          db.users.find((u) => u.referralCode && u.referralCode.toUpperCase() === rawReferralCode) ?? null;
        const refCheck = checkReferralEligibility({
          newUserId: user.id,
          newUserStatus: user.status,
          referrer: candidateReferrer,
          existingRewards: db.referralRewards,
          rewardAmount: DEFAULT_REFERRAL_REWARD_CHIPS,
        });
        if (candidateReferrer && refCheck.eligible && refCheck.amount > 0) {
          user.referredByUserId = candidateReferrer.id;
          candidateReferrer.chips += refCheck.amount;
          candidateReferrer.referralCount = (candidateReferrer.referralCount ?? 0) + 1;
          candidateReferrer.referralEarnedChips =
            (candidateReferrer.referralEarnedChips ?? 0) + refCheck.amount;
          const refTxId = newId('tx');
          db.referralRewards.push({
            id: newId('ref'),
            referrerUserId: candidateReferrer.id,
            referrerUsername: candidateReferrer.username,
            inviteeUserId: user.id,
            inviteeUsername: user.username,
            referralCode: candidateReferrer.referralCode ?? rawReferralCode,
            amount: refCheck.amount,
            txId: refTxId,
            createdAt: now,
          });
          referralTx = {
            id: refTxId,
            userId: candidateReferrer.id,
            type: 'referral_bonus',
            amount: refCheck.amount,
            balanceAfter: candidateReferrer.chips,
            description: `Davet ödülü: ${user.username} katıldı (+${refCheck.amount} TL)`,
            createdAt: now,
          };
          db.transactions.push(referralTx);
          referrerUser = candidateReferrer;
        }
      }

      return { user, token: signSessionToken(user), welcomeTx, referrerUser, referralTx };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    if (isPostgresConnected()) {
      const saved = await syncUserToPostgres(result.user);
      if (!saved) {
        res.status(500).json({ error: 'Kayıt veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
        return;
      }
      if (result.welcomeTx) await syncTransactionToPostgres(result.welcomeTx);
      if (result.referrerUser) await syncUserToPostgres(result.referrerUser);
      if (result.referralTx) await syncTransactionToPostgres(result.referralTx);
      const parsed = verifySessionToken(result.token);
      if (parsed?.jti) await syncSessionToPostgres(parsed.jti, result.user.id, parsed.exp);
    }

    setSessionCookie(res, result.token, req);
    res.status(201).json({
      token: result.token,
      user: toPublicUser(result.user),
    });
  } catch {
    res.status(500).json({ error: 'Kayıt işlemi sırasında veritabanı hatası oluştu.' });
  }
});

app.post('/api/auth/login', rateLimit('login', 30, 15 * 60 * 1000), async (req, res) => {
  const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const identifierLower = rawIdentifier.toLowerCase();
  const phoneLookup = normalizePhoneE164(rawIdentifier);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawIdentifier || !password) {
    res.status(400).json({ error: 'Telefon numarası veya kullanıcı adı ve şifre gereklidir.' });
    return;
  }

  const db = loadDb();
  let user = db.users.find(
    (u) =>
      (phoneLookup && u.phoneE164 === phoneLookup) ||
      u.usernameLower === identifierLower ||
      (u.emailLower && u.emailLower === identifierLower)
  );
  if (!user && isPostgresConnected()) {
    const fetched = await findUserInPostgresByIdentifier(identifierLower, phoneLookup);
    if (fetched) {
      const existingIdx = db.users.findIndex((u) => u.id === fetched.id);
      if (existingIdx >= 0) db.users[existingIdx] = fetched;
      else db.users.push(fetched);
      user = fetched;
    }
  }
  if (!user) {
    res.status(401).json({ error: 'Telefon numarası, kullanıcı adı veya şifre hatalı.' });
    return;
  }

  // Brute-force lockout check
  const lockState = isLoginLocked(user);
  if (lockState.locked) {
    const mins = Math.max(1, Math.ceil(lockState.remainingSec / 60));
    res.status(429).json({
      error: `Çok fazla hatalı şifre denemesi. Güvenlik için hesabınız ${mins} dakika geçici olarak kilitlendi.`,
      code: 'ACCOUNT_TEMP_LOCKED',
      remainingMs: lockState.remainingMs,
    });
    return;
  }

  const matchesPrimary = verifyPassword(password, user.passwordHash, user.passwordSalt);
  let matchedTemp = false;
  let tempExpiredOrUsed: 'expired' | 'used' | null = null;
  if (!matchesPrimary) {
    const tempCheck = canEvaluateTempPassword(user);
    if (tempCheck.usable && user.tempPasswordHash && user.tempPasswordSalt) {
      matchedTemp = verifyPassword(password, user.tempPasswordHash, user.tempPasswordSalt);
    } else if (tempCheck.reason === 'expired' || tempCheck.reason === 'used') {
      // Only mention temp status if this wasn't a normal password attempt with no temp set
      if (user.tempPasswordHash && user.tempPasswordSalt) {
        tempExpiredOrUsed = tempCheck.reason;
      }
    }
  }

  if (!matchesPrimary && !matchedTemp) {
    const updatedLock = await withDbWrite((d) => {
      const found = d.users.find((u) => u.id === user!.id);
      if (!found) return null;
      const next = registerFailedLoginAttempt(found);
      found.failedLoginAttempts = next.failedLoginAttempts;
      found.lockedUntil = next.lockedUntil;
      return { user: found, next };
    });
    if (updatedLock && isPostgresConnected()) {
      await syncUserToPostgres(updatedLock.user);
    }
    if (updatedLock?.next.lockedNow) {
      res.status(429).json({
        error: 'Çok fazla hatalı şifre denemesi. Güvenlik için hesabınız 10 dakika geçici olarak kilitlendi.',
        code: 'ACCOUNT_TEMP_LOCKED',
      });
      return;
    }
    if (tempExpiredOrUsed === 'expired') {
      res.status(401).json({ error: 'Geçici şifrenizin süresi dolmuş. Yöneticiden yeni geçici şifre isteyin.' });
      return;
    }
    if (tempExpiredOrUsed === 'used') {
      res.status(401).json({ error: 'Bu geçici şifre daha önce kullanıldı. Yeni şifrenizle giriş yapın.' });
      return;
    }
    const attemptsLeft = Math.max(0, 5 - (updatedLock?.next.failedLoginAttempts ?? 0));
    res.status(401).json({
      error:
        attemptsLeft > 0 && attemptsLeft <= 2
          ? `Şifre hatalı. ${attemptsLeft} deneme hakkınız kaldı.`
          : 'Telefon numarası, kullanıcı adı veya şifre hatalı.',
    });
    return;
  }

  if (user.status === 'pending_verification') {
    res.status(403).json({
      error: 'Hesabınız henüz doğrulanmadı.',
      status: user.status,
      canAppeal: false,
    });
    return;
  }
  if (user.status === 'under_review' || user.status === 'suspended' || user.status === 'banned') {
    const fallbackReason =
      user.status === 'under_review'
        ? 'Hesabınız geçici güvenlik incelemesindedir. İtiraz oluşturabilirsiniz.'
        : user.status === 'banned'
          ? 'Hesabınız yönetici kararıyla kalıcı olarak kapatılmıştır.'
          : 'Hesabınız geçici olarak askıya alınmıştır. İtiraz oluşturabilirsiniz.';
    res.status(403).json({
      error: user.restrictionReason || fallbackReason,
      restrictionReason: user.restrictionReason || fallbackReason,
      status: user.status,
      canAppeal: true,
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const savedUser = await withDbWrite((d) => {
    const found = d.users.find((u) => u.id === user!.id);
    if (!found) return null;
    found.lastActiveAt = nowIso;
    found.failedLoginAttempts = 0;
    found.lockedUntil = null;
    if (matchedTemp) {
      // Single-use temporary password consumed immediately; force password change!
      found.tempPasswordUsed = true;
      found.tempPasswordHash = null;
      found.tempPasswordSalt = null;
      found.tempPasswordExpiresAt = null;
      found.mustChangePassword = true;
    }
    return found;
  });
  const activeUser = savedUser ?? user;
  if (isPostgresConnected()) {
    await syncUserToPostgres(activeUser);
  }

  const token = signSessionToken(activeUser);
  const parsed = verifySessionToken(token);
  if (parsed?.jti && isPostgresConnected()) {
    await syncSessionToPostgres(parsed.jti, activeUser.id, parsed.exp);
  }
  setSessionCookie(res, token, req);
  res.json({
    token,
    user: toPublicUser(activeUser),
    mustChangePassword: Boolean(activeUser.mustChangePassword),
  });
});

// Real Google Sign-In via Google ID token verification (never fakes auth when unconfigured)
app.post('/api/auth/google', rateLimit('google-auth', 25, 15 * 60 * 1000), async (req, res) => {
  const googleStatus = getGoogleAuthStatus();
  if (!googleStatus.configured || !googleStatus.clientId) {
    res.status(503).json({
      error:
        'Google ile giriş bu ortamda henüz yapılandırılmamış. Sunucuda GOOGLE_CLIENT_ID tanımlanmalıdır.',
      code: 'GOOGLE_AUTH_UNCONFIGURED',
    });
    return;
  }
  if (!checkPersistentWriteAllowed(res)) return;

  const credential = typeof req.body?.credential === 'string' ? req.body.credential.trim() : '';
  const rawReferralCode = normalizeReferralCode(req.body?.referralCode);
  if (!credential) {
    res.status(400).json({ error: 'Google kimlik doğrulama bilgisi eksik.' });
    return;
  }

  const verified = await verifyGoogleIdToken(credential, googleStatus.clientId);
  if (!verified.ok) {
    res.status(401).json({ error: verified.error });
    return;
  }

  const { sub, email, emailLower, name, picture } = verified.identity;

  try {
    const result = await withDbWrite((db) => {
      const now = new Date().toISOString();
      let existing =
        db.users.find((u) => u.googleId && u.googleId === sub) ??
        db.users.find((u) => u.emailLower === emailLower);

      if (existing) {
        if (existing.role === 'admin' && existing.googleId !== sub) {
          return {
            error:
              'Yönetici hesabına güvenliğiniz için kullanıcı adı ve şifre ile giriş yapın.' as const,
            status: 403,
          };
        }
        if (
          existing.status === 'suspended' ||
          existing.status === 'banned' ||
          existing.status === 'under_review'
        ) {
          return {
            error:
              existing.restrictionReason ||
              'Hesabınız kısıtlanmış durumda. Lütfen yönetici ile iletişime geçin.' as const,
            status: 403,
          };
        }
        existing.googleId = sub;
        existing.emailVerified = true;
        if (!existing.email) existing.email = email;
        existing.lastActiveAt = now;
        existing.failedLoginAttempts = 0;
        existing.lockedUntil = null;
        return {
          user: existing,
          token: signSessionToken(existing),
          isNewUser: false,
          welcomeTx: null as ChipTransaction | null,
          referrerUser: null as StoredUser | null,
          referralTx: null as ChipTransaction | null,
        };
      }

      const existingUsernamesLower = new Set(db.users.map((u) => u.usernameLower));
      const username = deriveSafeUsername(name, email, existingUsernamesLower);
      const usernameLower = username.toLowerCase();
      // Unreachable random password hash so Google-only accounts cannot be logged into via empty/guessed password
      const { hash, salt } = hashPassword(crypto.randomBytes(32).toString('base64url'));
      const newUserId = newId('usr');
      const welcomeAmount = ONE_TIME_WELCOME_CHIPS;
      const newUser: StoredUser = {
        id: newUserId,
        username,
        usernameLower,
        email,
        emailLower,
        emailVerified: true,
        phone: null,
        phoneE164: null,
        phoneVerified: false,
        googleId: sub,
        authProvider: 'google',
        passwordHash: hash,
        passwordSalt: salt,
        tempPasswordHash: null,
        tempPasswordSalt: null,
        tempPasswordExpiresAt: null,
        tempPasswordUsed: false,
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastPasswordChangedAt: null,
        avatarUrl: picture || 'preset:crown-gold',
        role: 'user',
        status: 'active',
        chips: 0,
        withdrawableBalance: 0,
        welcomeBonusGranted: false,
        welcomeBonusTxId: null,
        payoutProfile: null,
        referralCode: generateReferralCode(newUserId),
        referredByUserId: null,
        referralCount: 0,
        referralEarnedChips: 0,
        favorites: [],
        createdAt: now,
        lastActiveAt: now,
        lastDailyBonusAt: null,
        totalSpins: 0,
        totalWon: 0,
        totalWagered: 0,
        biggestWin: 0,
      };
      db.users.push(newUser);

      let welcomeTx: ChipTransaction | null = null;
      if (shouldGrantOneTimeWelcomeBonus(newUser, db.transactions)) {
        newUser.chips = welcomeAmount;
        welcomeTx = {
          id: newId('tx'),
          userId: newUser.id,
          type: 'welcome',
          amount: welcomeAmount,
          balanceAfter: newUser.chips,
          description: `Yeni üye hoş geldin bonusu (+${welcomeAmount} çip · Google)`,
          createdAt: now,
        };
        newUser.welcomeBonusGranted = true;
        newUser.welcomeBonusTxId = welcomeTx.id;
        db.transactions.push(welcomeTx);
      }

      let referrerUser: StoredUser | null = null;
      let referralTx: ChipTransaction | null = null;
      if (rawReferralCode) {
        const candidateReferrer =
          db.users.find(
            (u) => u.referralCode && u.referralCode.toUpperCase() === rawReferralCode
          ) ?? null;
        const refCheck = checkReferralEligibility({
          newUserId: newUser.id,
          newUserStatus: newUser.status,
          referrer: candidateReferrer,
          existingRewards: db.referralRewards,
          rewardAmount: DEFAULT_REFERRAL_REWARD_CHIPS,
        });
        if (candidateReferrer && refCheck.eligible && refCheck.amount > 0) {
          newUser.referredByUserId = candidateReferrer.id;
          candidateReferrer.chips += refCheck.amount;
          candidateReferrer.referralCount = (candidateReferrer.referralCount ?? 0) + 1;
          candidateReferrer.referralEarnedChips =
            (candidateReferrer.referralEarnedChips ?? 0) + refCheck.amount;
          const refTxId = newId('tx');
          db.referralRewards.push({
            id: newId('ref'),
            referrerUserId: candidateReferrer.id,
            referrerUsername: candidateReferrer.username,
            inviteeUserId: newUser.id,
            inviteeUsername: newUser.username,
            referralCode: candidateReferrer.referralCode ?? rawReferralCode,
            amount: refCheck.amount,
            txId: refTxId,
            createdAt: now,
          });
          referralTx = {
            id: refTxId,
            userId: candidateReferrer.id,
            type: 'referral_bonus',
            amount: refCheck.amount,
            balanceAfter: candidateReferrer.chips,
            description: `Davet ödülü: ${newUser.username} katıldı (+${refCheck.amount} TL)`,
            createdAt: now,
          };
          db.transactions.push(referralTx);
          referrerUser = candidateReferrer;
        }
      }

      return {
        user: newUser,
        token: signSessionToken(newUser),
        isNewUser: true,
        welcomeTx,
        referrerUser,
        referralTx,
      };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    if (isPostgresConnected()) {
      const saved = await syncUserToPostgres(result.user);
      if (!saved) {
        res.status(500).json({ error: 'Google hesabı veritabanına kaydedilemedi.' });
        return;
      }
      if (result.welcomeTx) await syncTransactionToPostgres(result.welcomeTx);
      if (result.referrerUser) await syncUserToPostgres(result.referrerUser);
      if (result.referralTx) await syncTransactionToPostgres(result.referralTx);
      const parsed = verifySessionToken(result.token);
      if (parsed?.jti) await syncSessionToPostgres(parsed.jti, result.user.id, parsed.exp);
    }

    setSessionCookie(res, result.token, req);
    res.status(result.isNewUser ? 201 : 200).json({
      token: result.token,
      user: toPublicUser(result.user),
      isNewUser: result.isNewUser,
    });
  } catch {
    res.status(500).json({ error: 'Google ile giriş sırasında sunucu hatası oluştu.' });
  }
});

app.post('/api/auth/refresh', requireAuth, async (req: AuthedRequest, res) => {
  const user = req.user!;
  const token = signSessionToken(user);
  const parsed = verifySessionToken(token);
  if (parsed?.jti && isPostgresConnected()) {
    await syncSessionToPostgres(parsed.jti, user.id, parsed.exp);
  }
  setSessionCookie(res, token, req);
  res.json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/logout', async (req, res) => {
  const { token } = extractSessionToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload?.jti) {
      try {
        await withDbWrite((db) => {
          db.revokedSessions[payload.jti] = payload.exp;
        });
        if (isPostgresConnected()) {
          await revokeSessionInPostgres(payload.jti);
        }
      } catch {
        // still clear cookie even if write fails
      }
    }
  }
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

// Credential-verified appeal submission for under_review / suspended / banned users
app.post('/api/auth/appeals/submit', rateLimit('appeal-submit', 10, 15 * 60 * 1000), async (req, res) => {
  const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';

  if (!rawIdentifier || !password || message.length < 10) {
    res.status(400).json({ error: 'Kullanıcı bilgisi, şifre ve en az 10 karakterlik itiraz açıklaması gereklidir.' });
    return;
  }

  const identifierLower = rawIdentifier.toLowerCase();
  const phoneLookup = normalizePhoneE164(rawIdentifier);
  const outcome = await withDbWrite((db) => {
    const user = db.users.find(
      (u) =>
        u.emailLower === identifierLower ||
        u.usernameLower === identifierLower ||
        (phoneLookup && u.phoneE164 === phoneLookup)
    );
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      return { error: 'Hesap bilgileri doğrulanamadı.' as const, status: 401 };
    }
    if (db.accountAppeals.some((a) => a.userId === user.id && a.status === 'pending')) {
      return { error: 'Zaten incelemede olan bir itiraz talebiniz bulunuyor.' as const, status: 409 };
    }
    const appeal: AccountAppeal = {
      id: newId('apl'),
      userId: user.id,
      username: user.username,
      reasonShown: user.restrictionReason || `Hesap durumu: ${user.status}`,
      message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.accountAppeals.push(appeal);
    return { appeal };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncAppealToPostgres(outcome.appeal);
  }
  res.status(201).json({ appeal: outcome.appeal, message: 'İtirazınız alındı ve yönetici incelemesine iletildi.' });
});

// -------------------- Authenticated User Routes (Strict Isolation) --------------------

app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toPublicUser(req.user!) });
});

app.get('/api/me/security-status', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id)!;
  const appeals = db.accountAppeals
    .filter((a) => a.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    emailVerified: Boolean(user.emailVerified),
    phoneVerified: Boolean(user.phoneVerified),
    welcomeBonusGranted: Boolean(user.welcomeBonusGranted),
    welcomeBonusTxId: user.welcomeBonusTxId ?? null,
    status: user.status,
    reviewStatus: user.reviewStatus ?? 'clear',
    restrictionReason: user.restrictionReason ?? null,
    appeals,
  });
});

app.post('/api/me/welcome-bonus/claim', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const nowIso = new Date().toISOString();

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const check = checkWelcomeBonusEligibility({
      userId: user.id,
      emailLower: user.emailLower,
      emailVerified: Boolean(user.emailVerified),
      phoneE164: user.phoneE164 ?? null,
      phoneVerified: Boolean(user.phoneVerified),
      status: user.status,
      userAlreadyGranted: Boolean(user.welcomeBonusGranted),
      existingGrants: db.welcomeBonusGrants,
    });

    if (!check.eligible) {
      return {
        error: check.reason || 'Hoş geldin bonusu alınamıyor.' as const,
        code: check.code,
        status: check.code === 'EMAIL_NOT_VERIFIED' || check.code === 'ACCOUNT_NOT_ACTIVE' ? 403 : 409,
      };
    }

    // Server strictly determines bonus amount; any client-supplied amount is ignored
    const welcomeAmount = Math.max(1, Math.round(db.settings.welcomeChips));
    const txId = `wb_${crypto.randomBytes(8).toString('hex')}`;
    const grant: WelcomeBonusGrant = {
      id: newId('wbg'),
      userId: user.id,
      username: user.username,
      verifiedEmailLower: user.emailLower,
      verifiedPhoneE164: user.phoneVerified ? user.phoneE164 ?? null : null,
      amount: welcomeAmount,
      txId,
      grantedAt: nowIso,
    };
    db.welcomeBonusGrants.push(grant);
    user.chips += welcomeAmount;
    user.welcomeBonusGranted = true;
    user.welcomeBonusTxId = txId;
    user.lastActiveAt = nowIso;

    const tx: ChipTransaction = {
      id: txId,
      userId: user.id,
      type: 'welcome',
      amount: welcomeAmount,
      balanceAfter: user.chips,
      description: `Hoş geldin bonusu (+${welcomeAmount.toLocaleString('tr-TR')} TL)`,
      createdAt: nowIso,
    };
    db.transactions.push(tx);
    return { user, grant, tx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 409).json({ error: outcome.error, code: outcome.code });
    return;
  }

  if (isPostgresConnected()) {
    const pgOk = await atomicWelcomeBonusInPostgres(outcome.grant);
    if (!pgOk) {
      res.status(500).json({ error: 'Hoş geldin bonusu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.tx);
    await syncWelcomeBonusGrantToPostgres(outcome.grant);
  }
  res.json({ user: toPublicUser(outcome.user), grant: outcome.grant });
});

app.post('/api/me/appeals', requireAuth, async (req: AuthedRequest, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
  if (message.length < 10) {
    res.status(400).json({ error: 'Lütfen en az 10 karakterlik bir açıklama yazın.' });
    return;
  }
  const userId = req.user!.id;
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (db.accountAppeals.some((a) => a.userId === user.id && a.status === 'pending')) {
      return { error: 'Bekleyen bir itiraz talebiniz zaten mevcut.' as const, status: 409 };
    }
    const appeal: AccountAppeal = {
      id: newId('apl'),
      userId: user.id,
      username: user.username,
      reasonShown: user.restrictionReason || `Hesap durumu: ${user.status}`,
      message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.accountAppeals.push(appeal);
    return { appeal };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncAppealToPostgres(outcome.appeal);
  }
  res.status(201).json({ appeal: outcome.appeal });
});

app.patch('/api/me/profile', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const rawAvatar = req.body?.avatarUrl;
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : undefined;

  if (rawUsername !== undefined && !isValidUsername(rawUsername)) {
    res.status(400).json({ error: 'Kullanıcı adı 3-24 karakter olmalı ve özel karakter içermemelidir.' });
    return;
  }

  let normalizedPhone: string | null | undefined;
  if (rawPhone !== undefined) {
    if (rawPhone === '') {
      normalizedPhone = undefined;
    } else {
      const parsed = normalizePhoneE164(rawPhone);
      if (!parsed) {
        res.status(400).json({ error: 'Geçerli bir telefon numarası girin (ör. 05XX XXX XX XX).' });
        return;
      }
      normalizedPhone = parsed;
    }
  }

  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    if (rawUsername && rawUsername.toLowerCase() !== user.usernameLower) {
      const collision = db.users.find((u) => u.usernameLower === rawUsername.toLowerCase() && u.id !== userId);
      if (collision) {
        return {
          error:
            collision.role === 'admin'
              ? 'Bu kullanıcı adı korumalı yönetici hesabına aittir.'
              : ('Bu kullanıcı adı başka bir üyede kayıtlı.' as const),
          status: 409,
        };
      }
      user.username = rawUsername;
      user.usernameLower = rawUsername.toLowerCase();
    }

    if (normalizedPhone !== undefined && normalizedPhone !== user.phoneE164) {
      const phoneCollision = db.users.find((u) => u.phoneE164 === normalizedPhone && u.id !== userId);
      if (phoneCollision) {
        return {
          error:
            phoneCollision.role === 'admin'
              ? 'Bu telefon numarası korumalı yönetici hesabına aittir.'
              : ('Bu telefon numarası başka bir hesapta kayıtlı.' as const),
          status: 409,
        };
      }
      user.phoneE164 = normalizedPhone;
      user.phone = normalizedPhone ? maskPhoneE164(normalizedPhone) : null;
      if (!user.email && user.emailLower.endsWith('@phone.royalora.local') && normalizedPhone) {
        user.emailLower = `${normalizedPhone.replace(/\+/g, '')}@phone.royalora.local`;
      }
      // SMS verification is disabled; NEVER mark changed phone ownership as verified!
      user.phoneVerified = false;
    }

    if (rawAvatar !== undefined) {
      user.avatarUrl = sanitizeAvatar(rawAvatar);
    }
    user.lastActiveAt = new Date().toISOString();
    return { user };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(result.user);
    if (!saved) {
      res.status(500).json({ error: 'Profil güncellemesi veritabanına kaydedilemedi.' });
      return;
    }
  }
  res.json({ user: toPublicUser(result.user) });
});

app.post('/api/me/change-password', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const newPasswordConfirm =
    typeof req.body?.newPasswordConfirm === 'string' ? req.body.newPasswordConfirm : '';

  const pwCheck = validatePasswordStrength(newPassword);
  if (!pwCheck.ok) {
    res.status(400).json({ error: pwCheck.error ?? 'Yeni şifre en az 6 karakter olmalıdır.' });
    return;
  }
  if (newPassword !== newPasswordConfirm) {
    res.status(400).json({ error: 'Yeni şifre ve tekrarı eşleşmiyor.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const isForcedTempChange = Boolean(user.mustChangePassword);
    if (!isForcedTempChange) {
      if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) {
        return { error: 'Mevcut şifreniz hatalı.' as const, status: 401 };
      }
    }

    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.tempPasswordHash = null;
    user.tempPasswordSalt = null;
    user.tempPasswordExpiresAt = null;
    user.tempPasswordUsed = true;
    user.mustChangePassword = false;
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.passwordResetAt = nowIso;
    user.lastPasswordChangedAt = nowIso;
    user.lastActiveAt = nowIso;
    return { user };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(result.user);
    if (!saved) {
      res.status(500).json({ error: 'Şifre değişikliği veritabanına kaydedilemedi.' });
      return;
    }
  }

  // Issue fresh token valid after passwordResetAt
  const freshToken = signSessionToken(result.user);
  const parsed = verifySessionToken(freshToken);
  if (parsed?.jti && isPostgresConnected()) {
    await syncSessionToPostgres(parsed.jti, result.user.id, parsed.exp);
  }
  setSessionCookie(res, freshToken, req);
  res.json({
    ok: true,
    token: freshToken,
    user: toPublicUser(result.user),
    message: 'Şifreniz başarıyla güncellendi.',
  });
});

app.post('/api/me/favorites/:gameId', requireAuth, async (req: AuthedRequest, res) => {
  const gameId = req.params.gameId;
  if (!GAME_MAP[gameId]) {
    res.status(404).json({ error: 'Oyun bulunamadı.' });
    return;
  }
  const userId = req.user!.id;
  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const exists = user.favorites.includes(gameId);
    if (exists) {
      user.favorites = user.favorites.filter((id) => id !== gameId);
    } else {
      user.favorites = [...user.favorites, gameId];
    }
    user.lastActiveAt = new Date().toISOString();
    return { favorites: user.favorites, added: !exists };
  });
  res.json(result);
});

app.post('/api/me/daily-bonus', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const nowMs = Date.now();
    if (user.lastDailyBonusAt) {
      const elapsed = nowMs - new Date(user.lastDailyBonusAt).getTime();
      if (elapsed < DAILY_COOLDOWN_MS) {
        const remainingMs = DAILY_COOLDOWN_MS - elapsed;
        return {
          error: 'Günlük bonus TL ödülünü zaten aldınız. Yarın tekrar deneyin.' as const,
          remainingMs,
          status: 429,
        };
      }
    }

    const bonus = Math.max(0, Math.round(db.settings.dailyBonusChips));
    const nowIso = new Date(nowMs).toISOString();
    user.chips += bonus;
    user.lastDailyBonusAt = nowIso;
    user.lastActiveAt = nowIso;

    const tx: ChipTransaction = {
      id: newId('tx'),
      userId: user.id,
      type: 'daily_bonus',
      amount: bonus,
      balanceAfter: user.chips,
      description: 'Günlük ücretsiz bonus · Hem eğlen hem kazan',
      createdAt: nowIso,
    };
    db.transactions.push(tx);

    return { user: toPublicUser(user), rawUser: user, bonus, transaction: tx };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error, remainingMs: result.remainingMs });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(result.rawUser);
    if (!saved) {
      res.status(500).json({ error: 'Günlük bonus veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(result.transaction);
  }
  res.json({ user: result.user, bonus: result.bonus, transaction: result.transaction });
});

app.get('/api/me/transactions', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const db = loadDb();
  const transactions = db.transactions
    .filter((t) => t.userId === userId)
    .slice(-100)
    .reverse();
  res.json({ transactions });
});

app.get('/api/me/spins', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = typeof req.query.gameId === 'string' ? req.query.gameId : undefined;
  const db = loadDb();
  const spins = db.spins
    .filter((s) => s.userId === userId && (!gameId || s.gameId === gameId))
    .slice(-60)
    .reverse();
  res.json({ spins });
});

// -------------------- Slot Spin Route (Server-Authoritative RNG) --------------------

app.post('/api/games/:gameId/spin', requireAuth, async (req: AuthedRequest, res) => {
  const gameId = req.params.gameId;
  const game = GAME_MAP[gameId];
  if (!game) {
    res.status(404).json({ error: 'Slot oyunu bulunamadı.' });
    return;
  }

  const rawBet = Number(req.body?.bet);
  if (!Number.isFinite(rawBet) || !Number.isInteger(rawBet) || rawBet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis miktarı seçin.' });
    return;
  }

  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (user.status === 'suspended') {
      return { error: 'Hesabınız askıya alınmıştır.' as const, status: 403 };
    }
    if (db.settings.maintenanceMode && user.role !== 'admin') {
      return { error: 'Sistem şu anda bakım modundadır.' as const, status: 503 };
    }
    const status = db.gameStatuses[gameId];
    if (!status || !status.active) {
      return { error: 'Bu oyun şu anda geçici olarak pasif durumdadır.' as const, status: 403 };
    }
    if (rawBet < db.settings.minBet || rawBet > db.settings.maxBet) {
      return {
        error: `Bahis miktarı ${db.settings.minBet.toLocaleString('tr-TR')} ile ${db.settings.maxBet.toLocaleString('tr-TR')} TL arasında olmalıdır.` as const,
        status: 400,
      };
    }
    const currentFree = user.freeSpinsByGame?.[gameId] ?? 0;
    const useFreeSpin = currentFree > 0;
    const now = new Date().toISOString();

    if (!user.freeSpinsByGame) user.freeSpinsByGame = {};

    const spinTransactions: ChipTransaction[] = [];
    if (useFreeSpin) {
      user.freeSpinsByGame[gameId] = Math.max(0, currentFree - 1);
    } else {
      const deducted = deductPlayableBalance(user, rawBet);
      if (!deducted.ok) {
        return {
          error: 'Yetersiz sosyal oyun bakiyesi! Bahsi düşürün veya günlük bonusunuzu alın.' as const,
          status: 400,
          code: 'INSUFFICIENT_CHIPS' as const,
        };
      }
      const betTx: ChipTransaction = {
        id: newId('tx'),
        userId: user.id,
        type: 'spin_bet',
        amount: -rawBet,
        balanceAfter: user.chips,
        description: formatPlayableBetNote(`${game.name} bahis`, deducted.fromWithdrawable),
        gameId: game.id,
        createdAt: now,
      };
      db.transactions.push(betTx);
      spinTransactions.push(betTx);
    }

    // Execute independent cryptographically random spin tailored to this game's mechanic
    const evaluated = runSlotSpin(game, rawBet);

    if (evaluated.freeSpinsAwarded > 0) {
      user.freeSpinsByGame[gameId] = (user.freeSpinsByGame[gameId] ?? 0) + evaluated.freeSpinsAwarded;
    }

    // Credit free non-cashable social game win atomically (20% withdrawable bonus is DISABLED)
    const withdrawableAdded = calculateWithdrawableWinBonus(evaluated.totalWin, WITHDRAWABLE_WIN_RATE);
    if (evaluated.totalWin > 0) {
      user.chips += evaluated.totalWin;
      const winTx: ChipTransaction = {
        id: newId('tx'),
        userId: user.id,
        type: 'spin_win',
        amount: evaluated.totalWin,
        balanceAfter: user.chips,
        description: evaluated.bonusLabel ? `${game.name} — ${evaluated.bonusLabel}` : `${game.name} kazanç`,
        gameId: game.id,
        createdAt: now,
      };
      db.transactions.push(winTx);
      spinTransactions.push(winTx);
    }

    user.totalSpins += 1;
    if (!useFreeSpin) user.totalWagered += rawBet;
    user.totalWon += evaluated.totalWin;
    if (evaluated.totalWin > user.biggestWin) {
      user.biggestWin = evaluated.totalWin;
    }
    user.lastActiveAt = now;
    status.totalSpins += 1;

    const record: SpinRecord = {
      id: newId('sp'),
      userId: user.id,
      gameId: game.id,
      gameName: game.name,
      bet: rawBet,
      isFreeSpin: useFreeSpin,
      cols: evaluated.cols,
      rows: evaluated.rows,
      mechanic: evaluated.mechanic,
      totalWin: evaluated.totalWin,
      netDelta: useFreeSpin ? evaluated.totalWin : evaluated.totalWin - rawBet,
      winTier: evaluated.winTier,
      grid: evaluated.grid,
      winningLines: evaluated.winningLines,
      scatterWin: evaluated.scatterWin,
      cascadeSteps: evaluated.cascadeSteps,
      expandedReels: evaluated.expandedReels,
      wildOverlayPositions: evaluated.wildOverlayPositions,
      multiplierApplied: evaluated.multiplierApplied,
      freeSpinsAwarded: evaluated.freeSpinsAwarded,
      freeSpinsRemaining: user.freeSpinsByGame[gameId] ?? 0,
      jackpotHit: evaluated.jackpotHit,
      bonusResult: evaluated.bonusResult,
      bonusLabel: evaluated.bonusLabel,
      withdrawableAdded,
      createdAt: now,
    };
    db.spins.push(record);

    return {
      spin: record,
      user: toPublicUser(user),
      rawUser: user,
      spinTransactions,
      gameStatus: { ...status },
    };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error, code: outcome.code });
    return;
  }

  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await Promise.all([
      ...outcome.spinTransactions.map((tx) => syncTransactionToPostgres(tx)),
      syncSpinRecordToPostgres(outcome.spin),
      syncGameStatusToPostgres(outcome.gameStatus),
    ]);
  }

  res.json({ spin: outcome.spin, user: outcome.user });
});

// -------------------- Server-Authoritative Fishing, Arcade & Scratch Card Routes --------------------

app.post('/api/arcade/fishing/:gameId/shoot', requireAuth, async (req: AuthedRequest, res) => {
  const gameId = req.params.gameId;
  const special = SPECIAL_GAME_MAP[gameId];
  if (!special || special.kind !== 'fishing') {
    res.status(404).json({ error: 'Balık avı oyunu bulunamadı.' });
    return;
  }

  const bet = Number(req.body?.bet);
  const rawWeapon = req.body?.weapon;
  const weapon: 'normal' | 'triple' | 'bomb' =
    rawWeapon === 'bomb' || rawWeapon === 'triple' ? rawWeapon : 'normal';
  const rawTarget = typeof req.body?.targetKind === 'string' ? req.body.targetKind : 'clownfish';
  const targetKind: FishingTargetKind = (rawTarget in FISHING_TARGETS ? rawTarget : 'clownfish') as FishingTargetKind;

  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir atış bahsi seçin.' });
    return;
  }

  const costMult = weapon === 'bomb' ? 3 : weapon === 'triple' ? 2 : 1;
  const totalCost = Math.round(bet * costMult);
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (totalCost < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis miktarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, totalCost);
    if (!deducted.ok) {
      return { error: 'Yetersiz bakiye! Silahı veya bahsi düşürün.' as const, status: 400 };
    }
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId: user.id,
      type: 'arcade_bet',
      amount: -totalCost,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(
        `${special.name} (${weapon === 'bomb' ? 'Bomba Topu' : weapon === 'triple' ? 'Üçlü Atış' : 'Top Atışı'})`,
        deducted.fromWithdrawable
      ),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);

    const result = rollFishingShot(gameId, bet, targetKind, weapon);
    let winTx: ChipTransaction | null = null;
    if (result.payout > 0) {
      user.chips += result.payout;
      user.totalWon += result.payout;
      if (result.payout > user.biggestWin) user.biggestWin = result.payout;
      winTx = {
        id: newId('tx'),
        userId: user.id,
        type: 'arcade_win',
        amount: result.payout,
        balanceAfter: user.chips,
        description: `${special.name} — ${result.targetLabel} yakalandı`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }

    user.totalSpins += 1;
    user.totalWagered += totalCost;
    user.lastActiveAt = now;
    if (db.gameStatuses[gameId]) db.gameStatuses[gameId].totalSpins += 1;

    return { result, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/arcade/chicken/start', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  const difficulty: 'easy' | 'medium' | 'hard' =
    req.body?.difficulty === 'easy' || req.body?.difficulty === 'hard' ? req.body.difficulty : 'medium';

  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis miktarı girin.' });
    return;
  }

  const userId = req.user!.id;
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis miktarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) {
      return { error: 'Yetersiz bakiye!' as const, status: 400 };
    }

    // Cancel/close any previous unfinished round for same user (already paid)
    for (const [id, r] of Object.entries(db.chickenRounds)) {
      if (r.userId === userId && r.status === 'active') {
        delete db.chickenRounds[id];
      }
    }

    user.totalWagered += bet;
    user.totalSpins += 1;
    user.lastActiveAt = now;
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Chicken Road oyun başlangıcı', deducted.fromWithdrawable),
      gameId: 'chicken-road',
      createdAt: now,
    };
    db.transactions.push(betTx);
    if (db.gameStatuses['chicken-road']) db.gameStatuses['chicken-road'].totalSpins += 1;

    const multipliers = CHICKEN_MULTIPLIERS[difficulty];
    const roundId = newId('chk');
    const round = {
      roundId,
      userId,
      bet,
      difficulty,
      step: 0,
      maxSteps: multipliers.length,
      currentMultiplier: 1,
      potentialPayout: bet,
      multipliers,
      status: 'active' as const,
      payout: 0,
    };
    db.chickenRounds[roundId] = round;
    const { userId: _hidden, ...publicRound } = round;
    return { round: publicRound, user: toPublicUser(user), rawUser: user, betTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/arcade/chicken/step', requireAuth, async (req: AuthedRequest, res) => {
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId.trim() : '';
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const round = db.chickenRounds[roundId];
    if (!round || round.userId !== userId || round.status !== 'active') {
      return { error: 'Aktif Chicken Road turu bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const safe = rollChickenStep(round.difficulty);
    const now = new Date().toISOString();
    if (!safe) {
      round.status = 'crashed';
      round.payout = 0;
      round.potentialPayout = 0;
      const { userId: _hidden, ...publicRound } = round;
      return { round: publicRound, safe: false, user: toPublicUser(user) };
    }

    round.step += 1;
    round.currentMultiplier = round.multipliers[round.step - 1] ?? round.currentMultiplier;
    round.potentialPayout = Math.round(round.bet * round.currentMultiplier);

    let winTx: ChipTransaction | null = null;
    if (round.step >= round.maxSteps) {
      round.status = 'cashed_out';
      round.payout = round.potentialPayout;
      user.chips += round.payout;
      user.totalWon += round.payout;
      if (round.payout > user.biggestWin) user.biggestWin = round.payout;
      user.lastActiveAt = now;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: round.payout,
        balanceAfter: user.chips,
        description: `Chicken Road tam geçiş (${round.currentMultiplier}×)`,
        gameId: 'chicken-road',
        createdAt: now,
      };
      db.transactions.push(winTx);
    }

    const { userId: _hidden, ...publicRound } = round;
    return { round: publicRound, safe: true, user: toPublicUser(user), rawUser: user, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected() && 'rawUser' in outcome && outcome.rawUser && outcome.winTx) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, safe: outcome.safe, user: outcome.user });
});

app.post('/api/arcade/chicken/cashout', requireAuth, async (req: AuthedRequest, res) => {
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId.trim() : '';
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const round = db.chickenRounds[roundId];
    if (!round || round.userId !== userId || round.status !== 'active' || round.step < 1) {
      return { error: 'Bozdurulabilecek aktif adım bulunmuyor.' as const, status: 400 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const now = new Date().toISOString();
    round.status = 'cashed_out';
    round.payout = round.potentialPayout;
    user.chips += round.payout;
    user.totalWon += round.payout;
    if (round.payout > user.biggestWin) user.biggestWin = round.payout;
    user.lastActiveAt = now;
    const winTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_win',
      amount: round.payout,
      balanceAfter: user.chips,
      description: `Chicken Road kazanç alındı (${round.currentMultiplier}×)`,
      gameId: 'chicken-road',
      createdAt: now,
    };
    db.transactions.push(winTx);

    const { userId: _hidden, ...publicRound } = round;
    return { round: publicRound, user: toPublicUser(user), rawUser: user, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/arcade/arrow/shoot', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis miktarı girin.' });
    return;
  }
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis miktarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) return { error: 'Yetersiz bakiye!' as const, status: 400 };
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Forest Arrow atışı', deducted.fromWithdrawable),
      gameId: 'forest-arrow',
      createdAt: now,
    };
    db.transactions.push(betTx);

    const result = rollForestArrow(bet);
    let winTx: ChipTransaction | null = null;
    if (result.payout > 0) {
      user.chips += result.payout;
      user.totalWon += result.payout;
      if (result.payout > user.biggestWin) user.biggestWin = result.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: result.payout,
        balanceAfter: user.chips,
        description: `Forest Arrow isabet (${result.label})`,
        gameId: 'forest-arrow',
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (db.gameStatuses['forest-arrow']) db.gameStatuses['forest-arrow'].totalSpins += 1;

    return { result, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/arcade/twist/spin', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis miktarı girin.' });
    return;
  }
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis miktarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) return { error: 'Yetersiz bakiye!' as const, status: 400 };
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Twist çark dönüşü', deducted.fromWithdrawable),
      gameId: 'twist',
      createdAt: now,
    };
    db.transactions.push(betTx);

    const result = rollTwistSpin(bet);
    let winTx: ChipTransaction | null = null;
    if (result.payout > 0) {
      user.chips += result.payout;
      user.totalWon += result.payout;
      if (result.payout > user.biggestWin) user.biggestWin = result.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: result.payout,
        balanceAfter: user.chips,
        description: `Twist çarpan kazancı (${result.label})`,
        gameId: 'twist',
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (db.gameStatuses.twist) db.gameStatuses.twist.totalSpins += 1;

    return { result, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/arcade/scratch/:gameId/play', requireAuth, async (req: AuthedRequest, res) => {
  const gameId = req.params.gameId;
  const special = SPECIAL_GAME_MAP[gameId];
  if (!special || special.kind !== 'scratch') {
    res.status(404).json({ error: 'Kazı kazan oyunu bulunamadı.' });
    return;
  }
  const bet = Number(req.body?.bet);
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir kart tutarı girin.' });
    return;
  }
  const rawQty = req.body?.quantity === undefined ? 1 : Number(req.body.quantity);
  if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || rawQty < 1 || rawQty > 100) {
    res.status(400).json({ error: 'Kart adedi 1 ile 100 arasında tam sayı olmalıdır.' });
    return;
  }
  const pricing = computeScratchBundlePricing(bet, rawQty);
  const userId = req.user!.id;

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Kart tutarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, pricing.totalCost);
    if (!deducted.ok) {
      return {
        error: `Yetersiz bakiye! ${pricing.quantity} adet kart için ${pricing.totalCost.toLocaleString('tr-TR')} TL gerekli.` as const,
        status: 400,
      };
    }
    const betDesc = formatPlayableBetNote(
      pricing.quantity > 1
        ? pricing.discountAmount > 0
          ? `${special.name} ${pricing.quantity}× toplu alım (%10 indirim: -${pricing.discountAmount} TL)`
          : `${special.name} ${pricing.quantity}× toplu alım`
        : `${special.name} kart alımı`,
      deducted.fromWithdrawable
    );
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -pricing.totalCost,
      balanceAfter: user.chips,
      description: betDesc,
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);

    const rolled =
      pricing.quantity === 1
        ? (() => {
            const single = rollScratchCard(gameId, bet);
            return {
              pricing,
              cards: [single],
              totalWin: single.payout,
              winningCount: single.won ? 1 : 0,
            };
          })()
        : rollScratchBundle(gameId, bet, pricing.quantity);

    let winTx: ChipTransaction | null = null;
    if (rolled.totalWin > 0) {
      user.chips += rolled.totalWin;
      user.totalWon += rolled.totalWin;
      if (rolled.totalWin > user.biggestWin) user.biggestWin = rolled.totalWin;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.totalWin,
        balanceAfter: user.chips,
        description:
          pricing.quantity > 1
            ? `${special.name} toplu kazanç (${rolled.winningCount}/${pricing.quantity} kazanan kart)`
            : `${special.name} ikramiyesi (${rolled.cards[0].multiplier}×)`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += pricing.quantity;
    user.totalWagered += pricing.totalCost;
    user.lastActiveAt = now;
    if (db.gameStatuses[gameId]) db.gameStatuses[gameId].totalSpins += pricing.quantity;

    const bundle: ScratchBundleResult = {
      gameId,
      pricing: rolled.pricing,
      cards: rolled.cards,
      totalWin: rolled.totalWin,
      winningCount: rolled.winningCount,
      netDelta: rolled.totalWin - rolled.pricing.totalCost,
    };

    return {
      result: rolled.cards[0],
      bundle,
      user: toPublicUser(user),
      betTx,
      winTx,
      rawUser: user,
    };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, bundle: outcome.bundle, user: outcome.user });
});

// -------------------- Live Casino Routes (Roulette, Blackjack, Baccarat) --------------------

const VALID_ROULETTE_BETS = new Set<RouletteBetType>([
  'red',
  'black',
  'odd',
  'even',
  'low',
  'high',
  'green',
]);

const VALID_BACCARAT_BETS = new Set<BaccaratBetType>(['player', 'banker', 'tie']);

interface ActiveBlackjackRound {
  id: string;
  userId: string;
  bet: number;
  deck: PlayingCard[];
  playerCards: PlayingCard[];
  dealerCards: PlayingCard[];
  createdAtMs: number;
}

const activeBlackjackRounds = new Map<string, ActiveBlackjackRound>();

function toPublicBlackjackState(
  round: ActiveBlackjackRound,
  status: BlackjackRoundState['status'],
  payout: number
): BlackjackRoundState {
  const revealDealer = status !== 'active';
  const visibleDealerCards = revealDealer ? round.dealerCards : round.dealerCards.slice(0, 1);
  return {
    roundId: round.id,
    bet: round.bet,
    playerCards: round.playerCards,
    dealerCards: visibleDealerCards,
    dealerHiddenCount: revealDealer ? 0 : Math.max(0, round.dealerCards.length - 1),
    playerScore: scoreBlackjackHand(round.playerCards),
    dealerScore: scoreBlackjackHand(visibleDealerCards),
    canDouble: status === 'active' && round.playerCards.length === 2,
    status,
    payout,
  };
}

app.post('/api/casino/roulette/bet', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  const betType = String(req.body?.betType ?? '') as RouletteBetType;
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis tutarı girin.' });
    return;
  }
  if (!VALID_ROULETTE_BETS.has(betType)) {
    res.status(400).json({ error: 'Geçersiz rulet bahis türü.' });
    return;
  }
  const userId = req.user!.id;
  const gameId = 'live-roulette';

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis tutarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) {
      return { error: 'Yetersiz bakiye!' as const, status: 400 };
    }
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(`Canlı Rulet bahsi (${betType})`, deducted.fromWithdrawable),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);

    const rolled = rollRouletteRound(bet, betType);
    let winTx: ChipTransaction | null = null;
    if (rolled.payout > 0) {
      user.chips += rolled.payout;
      user.totalWon += rolled.payout;
      if (rolled.payout > user.biggestWin) user.biggestWin = rolled.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.payout,
        balanceAfter: user.chips,
        description: `Canlı Rulet kazancı (#${rolled.pocket} · ${rolled.multiplier}×)`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return { result: rolled, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/casino/blackjack/start', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis tutarı girin.' });
    return;
  }
  const userId = req.user!.id;
  const gameId = 'live-blackjack';

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis tutarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) {
      return { error: 'Yetersiz bakiye!' as const, status: 400 };
    }

    const deck = createShuffledDeck(4);
    const playerCards = [deck.pop()!, deck.pop()!];
    const dealerCards = [deck.pop()!, deck.pop()!];
    const round: ActiveBlackjackRound = {
      id: newId('bj'),
      userId,
      bet,
      deck,
      playerCards,
      dealerCards,
      createdAtMs: Date.now(),
    };

    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;

    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Canlı Blackjack el bahsi', deducted.fromWithdrawable),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);

    let winTx: ChipTransaction | null = null;
    if (isNaturalBlackjack(playerCards) || isNaturalBlackjack(dealerCards)) {
      const settled = settleBlackjackOutcome(playerCards, dealerCards, bet);
      if (settled.payout > 0) {
        user.chips += settled.payout;
        if (settled.outcome !== 'push') {
          user.totalWon += settled.payout;
          if (settled.payout > user.biggestWin) user.biggestWin = settled.payout;
        }
        winTx = {
          id: newId('tx'),
          userId,
          type: 'arcade_win',
          amount: settled.payout,
          balanceAfter: user.chips,
          description:
            settled.outcome === 'blackjack'
              ? 'Canlı Blackjack (2.5×)'
              : 'Canlı Blackjack berabere iadesi',
          gameId,
          createdAt: now,
        };
        db.transactions.push(winTx);
      }
      return {
        round: toPublicBlackjackState(round, settled.outcome, settled.payout),
        user: toPublicUser(user),
        rawUser: user,
        betTx,
        winTx,
      };
    }

    // Prune stale rounds (>2h) for this user
    for (const [k, v] of activeBlackjackRounds.entries()) {
      if (v.userId === userId || Date.now() - v.createdAtMs > 2 * 60 * 60 * 1000) {
        activeBlackjackRounds.delete(k);
      }
    }
    activeBlackjackRounds.set(round.id, round);

    return {
      round: toPublicBlackjackState(round, 'active', 0),
      user: toPublicUser(user),
      rawUser: user,
      betTx,
      winTx: null,
    };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/casino/blackjack/action', requireAuth, async (req: AuthedRequest, res) => {
  const roundId = String(req.body?.roundId ?? '');
  const action = String(req.body?.action ?? '');
  if (!roundId || !['hit', 'stand', 'double'].includes(action)) {
    res.status(400).json({ error: 'Geçersiz Blackjack hamlesi.' });
    return;
  }
  const userId = req.user!.id;
  const round = activeBlackjackRounds.get(roundId);
  if (!round || round.userId !== userId) {
    res.status(404).json({ error: 'Aktif Blackjack eli bulunamadı.' });
    return;
  }
  const gameId = 'live-blackjack';

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    const now = new Date().toISOString();
    let extraBetTx: ChipTransaction | null = null;
    let winTx: ChipTransaction | null = null;

    if (action === 'double') {
      if (round.playerCards.length !== 2) {
        return { error: 'İkiye katlama yalnızca ilk iki kartla yapılabilir.' as const, status: 400 };
      }
      const deducted = deductPlayableBalance(user, round.bet);
      if (!deducted.ok) {
        return { error: 'İkiye katlamak için yetersiz bakiye!' as const, status: 400 };
      }
      user.totalWagered += round.bet;
      extraBetTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_bet',
        amount: -round.bet,
        balanceAfter: user.chips,
        description: formatPlayableBetNote('Canlı Blackjack ikiye katlama', deducted.fromWithdrawable),
        gameId,
        createdAt: now,
      };
      db.transactions.push(extraBetTx);
      round.bet *= 2;
      round.playerCards.push(round.deck.pop()!);
    } else if (action === 'hit') {
      round.playerCards.push(round.deck.pop()!);
    }

    const pScore = scoreBlackjackHand(round.playerCards);
    const shouldResolve = action === 'stand' || action === 'double' || pScore >= 21;

    if (!shouldResolve) {
      user.lastActiveAt = now;
      return {
        round: toPublicBlackjackState(round, 'active', 0),
        user: toPublicUser(user),
        rawUser: user,
        extraBetTx,
        winTx: null,
      };
    }

    if (pScore <= 21) {
      while (scoreBlackjackHand(round.dealerCards) < 17) {
        round.dealerCards.push(round.deck.pop()!);
      }
    }

    const settled = settleBlackjackOutcome(round.playerCards, round.dealerCards, round.bet);
    activeBlackjackRounds.delete(round.id);

    if (settled.payout > 0) {
      user.chips += settled.payout;
      if (settled.outcome !== 'push') {
        user.totalWon += settled.payout;
        if (settled.payout > user.biggestWin) user.biggestWin = settled.payout;
      }
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: settled.payout,
        balanceAfter: user.chips,
        description:
          settled.outcome === 'push'
            ? 'Canlı Blackjack berabere iadesi'
            : `Canlı Blackjack kazancı (${settled.outcome})`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.lastActiveAt = now;

    return {
      round: toPublicBlackjackState(round, settled.outcome, settled.payout),
      user: toPublicUser(user),
      rawUser: user,
      extraBetTx,
      winTx,
    };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    if (outcome.extraBetTx) await syncTransactionToPostgres(outcome.extraBetTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/casino/baccarat/bet', requireAuth, async (req: AuthedRequest, res) => {
  const bet = Number(req.body?.bet);
  const betType = String(req.body?.betType ?? '') as BaccaratBetType;
  if (!Number.isFinite(bet) || !Number.isInteger(bet) || bet <= 0) {
    res.status(400).json({ error: 'Geçerli bir bahis tutarı girin.' });
    return;
  }
  if (!VALID_BACCARAT_BETS.has(betType)) {
    res.status(400).json({ error: 'Geçersiz Bakara bahis türü.' });
    return;
  }
  const userId = req.user!.id;
  const gameId = 'live-baccarat';

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') return { error: 'Aktif kullanıcı bulunamadı.' as const, status: 403 };
    if (bet < db.settings.minBet || bet > db.settings.maxBet) {
      return { error: `Bahis tutarı ${db.settings.minBet} - ${db.settings.maxBet} TL aralığında olmalıdır.` as const, status: 400 };
    }
    const now = new Date().toISOString();
    const deducted = deductPlayableBalance(user, bet);
    if (!deducted.ok) {
      return { error: 'Yetersiz bakiye!' as const, status: 400 };
    }
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(`Canlı Bakara bahsi (${betType})`, deducted.fromWithdrawable),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);

    const rolled = dealBaccaratRound(bet, betType);
    let winTx: ChipTransaction | null = null;
    if (rolled.payout > 0) {
      user.chips += rolled.payout;
      if (!rolled.push) {
        user.totalWon += rolled.payout;
        if (rolled.payout > user.biggestWin) user.biggestWin = rolled.payout;
      }
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.payout,
        balanceAfter: user.chips,
        description: rolled.push
          ? 'Canlı Bakara berabere iadesi'
          : `Canlı Bakara kazancı (${rolled.winner} · ${rolled.multiplier}×)`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;

    return { result: rolled, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(outcome.rawUser);
    if (!userSaved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi. Lütfen tekrar deneyin.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

// -------------------- ROYALORA VİP Referral Overview Route --------------------

app.get('/api/me/referrals', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const me = db.users.find((u) => u.id === req.user!.id);
  if (!me) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  const code = me.referralCode || generateReferralCode(me.id);
  const rewards = db.referralRewards
    .filter((r) => r.referrerUserId === me.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({
    referralCode: code,
    rewardPerInvite: DEFAULT_REFERRAL_REWARD_CHIPS,
    referralCount: me.referralCount ?? rewards.length,
    totalEarned: me.referralEarnedChips ?? rewards.reduce((s, r) => s + r.amount, 0),
    rewards,
  });
});

// -------------------- ROYALORA VİP Original Mini Games --------------------

app.post('/api/minigames/horse-race/run', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-horse-race';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  const horseId = typeof req.body?.horseId === 'string' ? req.body.horseId : '';
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  if (!HORSE_ROSTER.some((h) => h.id === horseId)) {
    res.status(400).json({ error: 'Geçerli bir at seçin.' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (db.gameStatuses[gameId] && !db.gameStatuses[gameId].active) {
      return { error: 'Bu oyun şu anda bakımda.' as const, status: 403 };
    }
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const rolled = rollHorseRace(bet, horseId);
    const now = new Date().toISOString();
    user.chips = spent.chipsAfter;
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(`At Yarışı (${horseId})`, spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    let winTx: ChipTransaction | null = null;
    if (rolled.payout > 0) {
      user.chips += rolled.payout;
      user.totalWon += rolled.payout;
      if (rolled.payout > user.biggestWin) user.biggestWin = rolled.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.payout,
        balanceAfter: user.chips,
        description: `At Yarışı kazancı (${rolled.winnerHorseName} · ${rolled.odds}×)`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return { result: rolled, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(outcome.rawUser);
    if (!saved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/minigames/card-match/play', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-card-match';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  const guess = req.body?.guess;
  const previousValue = typeof req.body?.previousValue === 'number' ? req.body.previousValue : undefined;
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  if (guess !== 'high' && guess !== 'low' && guess !== 'same') {
    res.status(400).json({ error: 'Geçerli bir tahmin seçin.' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (db.gameStatuses[gameId] && !db.gameStatuses[gameId].active) {
      return { error: 'Bu oyun şu anda bakımda.' as const, status: 403 };
    }
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const rolled = rollCardMatch(bet, guess, previousValue);
    const now = new Date().toISOString();
    user.chips = spent.chipsAfter;
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(`Kart Eşleştirme (${guess})`, spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    let winTx: ChipTransaction | null = null;
    if (rolled.payout > 0) {
      user.chips += rolled.payout;
      user.totalWon += rolled.payout;
      if (rolled.payout > user.biggestWin) user.biggestWin = rolled.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.payout,
        balanceAfter: user.chips,
        description: `Kart Eşleştirme kazancı (${rolled.multiplier}×)`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return { result: rolled, user: toPublicUser(user), rawUser: user, betTx, winTx };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(outcome.rawUser);
    if (!saved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

app.post('/api/minigames/rocket/start', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-rocket';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (db.gameStatuses[gameId] && !db.gameStatuses[gameId].active) {
      return { error: 'Bu oyun şu anda bakımda.' as const, status: 403 };
    }
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    user.chips = spent.chipsAfter;
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    const roundId = newId('rkt');
    const crashPoint = rollRocketCrashPoint();
    db.rocketRounds[roundId] = {
      roundId,
      userId,
      bet,
      crashPoint,
      status: 'active',
      payout: 0,
      startedAt: nowMs,
    };
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Roket Macerası kalkışı', spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return {
      round: { roundId, bet, status: 'active' as const, crashPointPreview: crashPoint },
      user: toPublicUser(user),
      rawUser: user,
      betTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.betTx);
  }
  res.json({
    round: { id: outcome.round.roundId, bet: outcome.round.bet, status: 'active' },
    crashAt: outcome.round.crashPointPreview,
    user: outcome.user,
  });
});

app.post('/api/minigames/rocket/cashout', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId : '';
  const multiplier = Number(req.body?.multiplier ?? 0);
  const outcome = await withDbWrite((db) => {
    const round = db.rocketRounds[roundId];
    if (!round || round.userId !== userId) return { error: 'Tur bulunamadı.' as const, status: 404 };
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (round.status !== 'active') {
      return {
        round: {
          roundId: round.roundId,
          bet: round.bet,
          status: round.status,
          crashPoint: round.crashPoint,
          payout: round.payout,
        },
        user: toPublicUser(user),
        rawUser: null,
        winTx: null,
      };
    }
    const now = new Date().toISOString();
    const safeMult = Number(multiplier.toFixed(2));
    if (!isRocketCashoutValid(safeMult, round.crashPoint)) {
      round.status = 'crashed';
      round.payout = 0;
      return {
        round: {
          roundId: round.roundId,
          bet: round.bet,
          status: 'crashed' as const,
          crashPoint: round.crashPoint,
          payout: 0,
        },
        user: toPublicUser(user),
        rawUser: user,
        winTx: null,
      };
    }
    const payout = Math.round(round.bet * safeMult);
    round.status = 'cashed_out';
    round.payout = payout;
    user.chips += payout;
    user.totalWon += payout;
    if (payout > user.biggestWin) user.biggestWin = payout;
    user.lastActiveAt = now;
    const winTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_win',
      amount: payout,
      balanceAfter: user.chips,
      description: `Roket Macerası çıkışı (${safeMult.toFixed(2)}×)`,
      gameId: 'mini-rocket',
      createdAt: now,
    };
    db.transactions.push(winTx);
    return {
      round: {
        roundId: round.roundId,
        bet: round.bet,
        status: 'cashed_out' as const,
        cashoutMultiplier: safeMult,
        crashPoint: round.crashPoint,
        payout,
      },
      user: toPublicUser(user),
      rawUser: user,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected() && outcome.rawUser) {
    await syncUserToPostgres(outcome.rawUser);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/fruit-pop/start', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-fruit-pop';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const now = new Date().toISOString();
    user.chips = spent.chipsAfter;
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    const roundId = newId('frp');
    const board = createFruitPopBoard();
    db.fruitPopRounds[roundId] = {
      roundId,
      userId,
      bet,
      board,
      revealed: {},
      safeHits: 0,
      status: 'active',
      payout: 0,
    };
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Meyve Patlatma turu', spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return {
      round: {
        roundId,
        bet,
        status: 'active' as const,
        revealed: {},
        safeHits: 0,
        currentMultiplier: 1,
        potentialPayout: bet,
        multipliers: FRUIT_POP_MULTIPLIERS,
        payout: 0,
      },
      user: toPublicUser(user),
      rawUser: user,
      betTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.betTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/fruit-pop/pick', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId : '';
  const tileIndex = Math.round(Number(req.body?.tileIndex ?? -1));
  if (tileIndex < 0 || tileIndex > 8) {
    res.status(400).json({ error: 'Geçersiz kare.' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const round = db.fruitPopRounds[roundId];
    if (!round || round.userId !== userId) return { error: 'Tur bulunamadı.' as const, status: 404 };
    const user = db.users.find((u) => u.id === userId)!;
    const revealedFull = (): Record<number, typeof round.board[number]> => {
      const map: Record<number, typeof round.board[number]> = {};
      round.board.forEach((t, i) => {
        map[i] = t;
      });
      return map;
    };
    if (round.status !== 'active' || round.revealed[tileIndex] !== undefined) {
      const m = round.safeHits > 0 ? FRUIT_POP_MULTIPLIERS[Math.min(FRUIT_POP_MULTIPLIERS.length - 1, round.safeHits - 1)] : 1;
      return {
        round: {
          roundId: round.roundId,
          bet: round.bet,
          status: round.status,
          revealed: round.status === 'active' ? round.revealed : revealedFull(),
          safeHits: round.safeHits,
          currentMultiplier: round.status === 'busted' ? 0 : m,
          potentialPayout: round.status === 'busted' ? 0 : Math.round(round.bet * m),
          multipliers: FRUIT_POP_MULTIPLIERS,
          payout: round.payout,
        },
        user: toPublicUser(user),
        rawUser: null,
        winTx: null,
      };
    }
    const tile = round.board[tileIndex];
    round.revealed[tileIndex] = tile;
    let winTx: ChipTransaction | null = null;
    if (tile === 'bomb') {
      round.status = 'busted';
      round.payout = 0;
      return {
        round: {
          roundId: round.roundId,
          bet: round.bet,
          status: 'busted' as const,
          revealed: revealedFull(),
          safeHits: round.safeHits,
          currentMultiplier: 0,
          potentialPayout: 0,
          multipliers: FRUIT_POP_MULTIPLIERS,
          payout: 0,
        },
        user: toPublicUser(user),
        rawUser: user,
        winTx: null,
      };
    }
    round.safeHits += 1;
    const mult = FRUIT_POP_MULTIPLIERS[Math.min(FRUIT_POP_MULTIPLIERS.length - 1, round.safeHits - 1)];
    const potentialPayout = Math.round(round.bet * mult);
    if (round.safeHits >= FRUIT_POP_MULTIPLIERS.length) {
      round.status = 'cashed_out';
      round.payout = potentialPayout;
      user.chips += potentialPayout;
      user.totalWon += potentialPayout;
      if (potentialPayout > user.biggestWin) user.biggestWin = potentialPayout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: potentialPayout,
        balanceAfter: user.chips,
        description: `Meyve Patlatma tam temizlik (${mult}×)`,
        gameId: 'mini-fruit-pop',
        createdAt: new Date().toISOString(),
      };
      db.transactions.push(winTx);
    }
    return {
      round: {
        roundId: round.roundId,
        bet: round.bet,
        status: round.status,
        revealed: round.status === 'active' ? round.revealed : revealedFull(),
        safeHits: round.safeHits,
        currentMultiplier: mult,
        potentialPayout,
        multipliers: FRUIT_POP_MULTIPLIERS,
        payout: round.payout,
      },
      user: toPublicUser(user),
      rawUser: winTx ? user : null,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected() && outcome.rawUser) {
    await syncUserToPostgres(outcome.rawUser);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/fruit-pop/cashout', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId : '';
  const outcome = await withDbWrite((db) => {
    const round = db.fruitPopRounds[roundId];
    if (!round || round.userId !== userId) return { error: 'Tur bulunamadı.' as const, status: 404 };
    const user = db.users.find((u) => u.id === userId)!;
    if (round.status !== 'active' || round.safeHits === 0) {
      return { error: 'Önce en az bir meyve açmalısınız.' as const, status: 400 };
    }
    const mult = FRUIT_POP_MULTIPLIERS[Math.min(FRUIT_POP_MULTIPLIERS.length - 1, round.safeHits - 1)];
    const payout = Math.round(round.bet * mult);
    round.status = 'cashed_out';
    round.payout = payout;
    user.chips += payout;
    user.totalWon += payout;
    if (payout > user.biggestWin) user.biggestWin = payout;
    const winTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_win',
      amount: payout,
      balanceAfter: user.chips,
      description: `Meyve Patlatma kazancı (${mult}×)`,
      gameId: 'mini-fruit-pop',
      createdAt: new Date().toISOString(),
    };
    db.transactions.push(winTx);
    const revealedFull: Record<number, typeof round.board[number]> = {};
    round.board.forEach((t, i) => {
      revealedFull[i] = t;
    });
    return {
      round: {
        roundId: round.roundId,
        bet: round.bet,
        status: 'cashed_out' as const,
        revealed: revealedFull,
        safeHits: round.safeHits,
        currentMultiplier: mult,
        potentialPayout: payout,
        multipliers: FRUIT_POP_MULTIPLIERS,
        payout,
      },
      user: toPublicUser(user),
      rawUser: user,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/memory/start', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-memory';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const now = new Date().toISOString();
    user.chips = spent.chipsAfter;
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    const roundId = newId('mem');
    const board = createMemoryBoard();
    db.memoryRounds[roundId] = {
      roundId,
      userId,
      bet,
      board,
      maxMoves: MEMORY_MAX_MOVES,
      status: 'active',
      payout: 0,
    };
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Hafıza Oyunu turu', spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return {
      round: {
        roundId,
        bet,
        board,
        maxMoves: MEMORY_MAX_MOVES,
        status: 'active' as const,
        payout: 0,
      },
      user: toPublicUser(user),
      rawUser: user,
      betTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.betTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/memory/complete', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = typeof req.body?.roundId === 'string' ? req.body.roundId : '';
  const moves = Math.round(Number(req.body?.moves ?? 0));
  const won = Boolean(req.body?.won);
  const outcome = await withDbWrite((db) => {
    const round = db.memoryRounds[roundId];
    if (!round || round.userId !== userId) return { error: 'Tur bulunamadı.' as const, status: 404 };
    const user = db.users.find((u) => u.id === userId)!;
    if (round.status !== 'active') {
      return {
        round: {
          roundId: round.roundId,
          bet: round.bet,
          board: round.board,
          maxMoves: round.maxMoves,
          status: round.status,
          payout: round.payout,
        },
        user: toPublicUser(user),
        rawUser: null,
        winTx: null,
      };
    }
    const scored = scoreMemoryCompletion(moves, round.bet, won);
    round.payout = scored.payout;
    round.status = scored.payout > 0 ? 'completed' : 'failed';
    let winTx: ChipTransaction | null = null;
    if (scored.payout > 0) {
      user.chips += scored.payout;
      user.totalWon += scored.payout;
      if (scored.payout > user.biggestWin) user.biggestWin = scored.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: scored.payout,
        balanceAfter: user.chips,
        description: `Hafıza Oyunu kazancı (${moves} hamle · ${scored.multiplier}×)`,
        gameId: 'mini-memory',
        createdAt: new Date().toISOString(),
      };
      db.transactions.push(winTx);
    }
    return {
      round: {
        roundId: round.roundId,
        bet: round.bet,
        board: round.board,
        maxMoves: round.maxMoves,
        status: round.status,
        movesUsed: moves,
        multiplier: scored.multiplier,
        payout: scored.payout,
      },
      user: toPublicUser(user),
      rawUser: winTx ? user : null,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected() && outcome.rawUser) {
    await syncUserToPostgres(outcome.rawUser);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/minigames/lucky-wheel/spin', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'mini-lucky-wheel';
  const bet = Math.round(Number(req.body?.bet ?? 0));
  if (!Number.isFinite(bet) || bet < 1 || bet > 50000) {
    res.status(400).json({ error: 'Geçerli bir oyun tutarı girin (1 - 50.000 TL).' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const spent = deductPlayableBalance(user, bet);
    if (!spent.ok) {
      return { error: `Yetersiz oyun bakiyesi. Gerekli: ${bet} TL` as const, status: 400 };
    }
    const rolled = rollLuckyWheel(bet);
    const now = new Date().toISOString();
    user.chips = spent.chipsAfter;
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -bet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote('Şans Çarkı çevirme', spent.fromChips),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    let winTx: ChipTransaction | null = null;
    if (rolled.payout > 0) {
      user.chips += rolled.payout;
      user.totalWon += rolled.payout;
      if (rolled.payout > user.biggestWin) user.biggestWin = rolled.payout;
      winTx = {
        id: newId('tx'),
        userId,
        type: 'arcade_win',
        amount: rolled.payout,
        balanceAfter: user.chips,
        description: `Şans Çarkı kazancı (${rolled.label})`,
        gameId,
        createdAt: now,
      };
      db.transactions.push(winTx);
    }
    user.totalSpins += 1;
    user.totalWagered += bet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    db.gameStatuses[gameId].totalSpins += 1;
    return {
      result: rolled,
      segments: LUCKY_WHEEL_SEGMENTS,
      user: toPublicUser(user),
      rawUser: user,
      betTx,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(outcome.rawUser);
    if (!saved) {
      res.status(500).json({ error: 'Oyun sonucu veritabanına kaydedilemedi.' });
      return;
    }
    await syncTransactionToPostgres(outcome.betTx);
    if (outcome.winTx) await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ result: outcome.result, user: outcome.user });
});

// Keep references used for clean TS checking
void MEMORY_SYMBOLS;

// -------------------- 101 Okey Luxury Table Routes --------------------

function settleOkeyWinIfNeeded(
  round: ReturnType<typeof createOkeyRound>,
  user: { chips: number; withdrawableBalance?: number; totalWon: number; biggestWin: number },
  userId: string,
  db: Parameters<Parameters<typeof withDbWrite>[0]>[0]
): ChipTransaction | null {
  if (round.status !== 'won' || round.payoutSettled || !round.payout || round.payout <= 0) {
    return null;
  }
  const now = new Date().toISOString();
  const payout = Math.round(round.payout);
  const withdrawableAdded = calculateWithdrawableWinBonus(payout, WITHDRAWABLE_WIN_RATE);
  user.chips += payout;
  user.withdrawableBalance = (user.withdrawableBalance ?? 0) + withdrawableAdded;
  user.totalWon += payout;
  if (payout > user.biggestWin) user.biggestWin = payout;
  round.withdrawableAdded = withdrawableAdded;
  round.payoutSettled = true;
  const winTx: ChipTransaction = {
    id: newId('tx'),
    userId,
    type: 'arcade_win',
    amount: payout,
    balanceAfter: user.chips,
    description:
      withdrawableAdded > 0
        ? `101 Okey masa kazancı (+${withdrawableAdded.toLocaleString('tr-TR')} TL çekilebilir)`
        : '101 Okey masa kazancı',
    gameId: 'okey-101',
    createdAt: now,
  };
  db.transactions.push(winTx);
  return winTx;
}

app.get('/api/games/fairness', requireAuth, (_req, res) => {
  res.json({
    rngAlgorithm: 'Node.js crypto.randomInt (CSPRNG — Kriptografik Güvenli Rastgele Sayı Üreteci)',
    serverAuthoritative: true,
    adminCanAlterOutcomes: false,
    statement:
      'Tüm oyun sonuçları sunucu tarafında kriptografik olarak güvenli RNG ile hesaplanır. Yönetici paneli dahil hiçbir hesap oyun sonuçlarına müdahale edemez veya kaybettirmeye zorlayamaz.',
    categories: [
      {
        id: 'okey-101',
        title: '101 Okey (Katlamasız / Katlamalı / Turbo 1–6★)',
        gamesCount: 1,
        oddsSummary: '106 taş Fisher-Yates CSPRNG karıştırma · Her elde SHA-256 deste özeti (seedHash)',
        rtpRange: 'Havuz bazlı (4×–12× Turbo)',
        rulesSummary: '22/21 dağıtım, gerçek seri/çift açma, yandan taş alma, taş işleme, akıllı ve hızlı (1–4 sn) şeffaf otomatik rakipler.',
      },
      {
        id: 'slots',
        title: 'Slot Oyunları (22 Oyun)',
        gamesCount: 22,
        oddsSummary: 'Ağırlıklı sembol makaraları, sunucu tarafında her dönüşte bağımsız CSPRNG hesabı',
        rtpRange: '%94 – %97 teorik',
        rulesSummary: 'Çizgi, küme (cluster) ve ways-to-win ödeme tabloları sabit ve şeffaftır.',
      },
      {
        id: 'live-casino',
        title: 'Canlı Casino (Rulet, Blackjack, Bakara)',
        gamesCount: 3,
        oddsSummary: 'Avrupa Ruleti: 37 cep (Kırmızı/Siyah 18/37 = %48,65) · Blackjack & Bakara: 52 kart deste olasılıkları',
        rtpRange: '%97,3 – %99,0 teorik',
        rulesSummary: 'Klasik uluslararası masa kuralları geçerlidir.',
      },
      {
        id: 'mini-games',
        title: 'Mini Oyunlar & Arcade',
        gamesCount: 12,
        oddsSummary: 'At Yarışı, Kart Eşleştirme, Roket Macerası, Meyve Patlatma, Hafıza Oyunu, Şans Çarkı, Balık Avı, Kazı Kazan',
        rtpRange: '%93 – %96 teorik',
        rulesSummary: 'Tüm çarpanlar ve olasılık ağırlıkları sunucuda sabit tanımlıdır.',
      },
    ],
  });
});

app.get('/api/okey/active', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const db = loadDb();
  const active = Object.values(db.okeyRounds)
    .filter((r) => r.userId === userId && r.status === 'active')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  res.json({ round: active ? toOkeyPublicState(active) : null });
});

app.post('/api/okey/start', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const gameId = 'okey-101';
  const entryBet = Math.round(Number(req.body?.bet ?? 50));
  const mode = req.body?.mode === 'katlamali' ? 'katlamali' : 'katlamasiz';
  const rawStars = req.body?.turboStars != null ? Math.round(Number(req.body.turboStars)) : null;
  const turboStars =
    rawStars !== null && rawStars >= 1 && rawStars <= 6
      ? (rawStars as 1 | 2 | 3 | 4 | 5 | 6)
      : null;
  const idempotencyKey =
    typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim().length > 0
      ? req.body.idempotencyKey.trim().slice(0, 80)
      : undefined;

  if (!OKEY_ENTRY_BETS.includes(entryBet as (typeof OKEY_ENTRY_BETS)[number])) {
    res.status(400).json({ error: `Geçerli bir masa girişi seçin (${OKEY_ENTRY_BETS.join(' / ')} TL).` });
    return;
  }

  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    // Prevent double-charge via idempotency key or resuming already active round
    if (idempotencyKey) {
      const existingByKey = Object.values(db.okeyRounds).find(
        (r) => r.userId === userId && r.idempotencyKey === idempotencyKey
      );
      if (existingByKey) {
        return {
          round: toOkeyPublicState(existingByKey),
          user: toPublicUser(user),
          rawUser: user,
          betTx: null,
          reused: true,
        };
      }
    }
    const existingActive = Object.values(db.okeyRounds).find(
      (r) => r.userId === userId && r.status === 'active'
    );
    if (existingActive) {
      return {
        round: toOkeyPublicState(existingActive),
        user: toPublicUser(user),
        rawUser: user,
        betTx: null,
        reused: true,
      };
    }

    const spent = deductPlayableBalance(user, entryBet);
    if (!spent.ok) {
      return {
        error: `Yetersiz bakiye (Sanal oyun kredisi). Gerekli: ${entryBet} TL` as const,
        status: 400,
      };
    }
    const now = new Date().toISOString();
    const round = createOkeyRound(userId, entryBet, undefined, {
      mode,
      turboStars,
      idempotencyKey,
      playerName: user.username,
      excludeNames: db.users.map((u) => u.username),
    });
    round.usedFromWithdrawable = spent.fromWithdrawable;
    if (spent.fromWithdrawable > 0) {
      round.statusMessage = `Normal bakiye bittiği için ${spent.fromWithdrawable.toLocaleString('tr-TR')} TL çekilebilir bakiyeden kullanıldı. 22 taş elinde!`;
    }
    db.okeyRounds[round.roundId] = round;
    const betTx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'arcade_bet',
      amount: -entryBet,
      balanceAfter: user.chips,
      description: formatPlayableBetNote(
        `101 Okey (${mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'}${turboStars ? ` · ${turboStars}★ Turbo` : ''})`,
        spent.fromWithdrawable
      ),
      gameId,
      createdAt: now,
    };
    db.transactions.push(betTx);
    user.totalSpins += 1;
    user.totalWagered += entryBet;
    user.lastActiveAt = now;
    if (!db.gameStatuses[gameId]) {
      db.gameStatuses[gameId] = { id: gameId, active: true, totalSpins: 0 };
    }
    db.gameStatuses[gameId].totalSpins += 1;
    return {
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
      rawUser: user,
      betTx,
      reused: false,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (outcome.betTx && isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.betTx);
  }
  res.json({ round: outcome.round, user: outcome.user, reused: outcome.reused });
});

app.post('/api/okey/draw', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const source: 'deck' | 'discard' = req.body?.source === 'discard' ? 'discard' : 'deck';
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const result = drawOkeyTile(round, source);
    const winTx = settleOkeyWinIfNeeded(round, user, userId, db);
    if (!result.ok) {
      // Deck may have just ended and settled round
      if (round.status !== 'active') {
        return {
          round: toOkeyPublicState(round),
          user: toPublicUser(user),
          rawUser: user,
          winTx,
          drawnTile: null,
        };
      }
      return { error: result.error, status: 400 };
    }
    return {
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
      rawUser: user,
      winTx,
      drawnTile: result.tile,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (outcome.winTx && isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user, drawnTile: outcome.drawnTile });
});

app.post('/api/okey/open', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const kind: 'seri' | 'cift' = req.body?.kind === 'cift' ? 'cift' : 'seri';
  const selectedTileIds = Array.isArray(req.body?.tileIds)
    ? req.body.tileIds.filter((id: unknown): id is string => typeof id === 'string')
    : undefined;
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const result = openOkeyMelds(round, kind, selectedTileIds);
    if (!result.ok) {
      return { error: result.error, status: 400 };
    }
    const winTx = settleOkeyWinIfNeeded(round, user, userId, db);
    return {
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
      rawUser: user,
      winTx,
      addedMelds: result.addedMelds,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (outcome.winTx && isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user, addedMelds: outcome.addedMelds });
});

app.post('/api/okey/discard', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const tileId = String(req.body?.tileId ?? '');
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const result = discardOkeyTile(round, tileId);
    if (!result.ok) {
      return { error: result.error, status: 400 };
    }
    const winTx = settleOkeyWinIfNeeded(round, user, userId, db);
    return {
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
      rawUser: user,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (outcome.winTx && isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/okey/layoff', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const tileId = String(req.body?.tileId ?? '');
  const targetMeldId = typeof req.body?.targetMeldId === 'string' ? req.body.targetMeldId : undefined;
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const result = layOffOkeyTile(round, tileId, targetMeldId);
    if (!result.ok) return { error: result.error, status: 400 };
    const winTx = settleOkeyWinIfNeeded(round, user, userId, db);
    return {
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
      rawUser: user,
      winTx,
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (outcome.winTx && isPostgresConnected()) {
    await syncUserToPostgres(outcome.rawUser);
    await syncTransactionToPostgres(outcome.winTx);
  }
  res.json({ round: outcome.round, user: outcome.user });
});

app.post('/api/okey/abandon', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const { penaltyApplied } = abandonOkeyRound(round);
    return {
      penaltyApplied,
      round: toOkeyPublicState(round),
      user: toPublicUser(user),
    };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  res.json(outcome);
});

void OKEY_TURBO_TABLES;

app.post('/api/okey/chat', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const roundId = String(req.body?.roundId ?? '');
  const text = sanitizeChatBody(req.body?.text ?? '');
  if (!text) {
    res.status(400).json({ error: 'Boş mesaj gönderilemez.' });
    return;
  }
  const outcome = await withDbWrite((db) => {
    const round = db.okeyRounds[roundId];
    if (!round || round.userId !== userId) {
      return { error: 'Okey masası bulunamadı.' as const, status: 404 };
    }
    const user = db.users.find((u) => u.id === userId);
    const entry = addPlayerChat(round, user?.username ?? 'Sen', text);
    return { entry, round: toOkeyPublicState(round) };
  });
  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  res.json({ entry: outcome.entry, round: outcome.round });
});

// -------------------- Secure Admin Routes --------------------

app.get('/api/admin/status', (_req, res) => {
  res.json(getAdminSetupState());
});

// First-run one-time admin claim / bootstrap ONLY when ADMIN_PASSCODE env is unset and not yet claimed
app.post('/api/admin/bootstrap', rateLimit('admin-boot', 10, 15 * 60 * 1000), async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  if (getEnvAdminPasscode().length > 0) {
    res.status(403).json({ error: 'Yönetici şifresi sunucu ortam değişkeni ile yapılandırılmış.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const existingToken = extractSessionToken(req).token;

  if (passcode.length < 8 || passcode.length > 100) {
    res.status(400).json({ error: 'Yönetici şifresi en az 8 karakter olmalıdır.' });
    return;
  }

  const result = await withDbWrite((db) => {
    if (db.adminCredential) {
      return { error: 'İlk yönetici kurulumu daha önce tamamlanmış.' as const, status: 403 };
    }

    const now = new Date().toISOString();
    const { hash, salt } = hashPassword(passcode);

    let adminUser: StoredUser | undefined;
    if (existingToken) {
      const payload = verifySessionToken(existingToken);
      if (payload) {
        adminUser = db.users.find((u) => u.id === payload.sub);
      }
    }

    let welcomeTx: ChipTransaction | null = null;
    if (adminUser) {
      adminUser.role = 'admin';
      adminUser.status = 'active';
      adminUser.emailVerified = true;
      adminUser.lastActiveAt = now;
    } else {
      if (!/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(username)) {
        return { error: 'Geçerli bir yönetici kullanıcı adı girin (3-24 karakter).' as const, status: 400 };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { error: 'Geçerli bir yönetici e-posta adresi girin.' as const, status: 400 };
      }
      const conflict = checkRegistrationConflicts(db.users, {
        usernameLower: username.toLowerCase(),
        emailLower: email.toLowerCase(),
      });
      if (!conflict.ok) {
        return {
          error: 'Bu kullanıcı adı veya e-posta zaten kayıtlı. Önce giriş yapıp yönetici kurulumunu tamamlayın.' as const,
          status: 409,
        };
      }
      const userPass = hashPassword(passcode);
      adminUser = {
        id: newId('adm'),
        username,
        usernameLower: username.toLowerCase(),
        email,
        emailLower: email.toLowerCase(),
        emailVerified: true,
        passwordHash: userPass.hash,
        passwordSalt: userPass.salt,
        avatarUrl: 'preset:crown-gold',
        role: 'admin',
        status: 'active',
        chips: Math.max(10000, Math.round(db.settings.welcomeChips)),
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
      welcomeTx = {
        id: newId('tx'),
        userId: adminUser.id,
        type: 'welcome',
        amount: adminUser.chips,
        balanceAfter: adminUser.chips,
        description: 'Yönetici hesabı başlangıç bakiyesi',
        createdAt: now,
      };
      db.transactions.push(welcomeTx);
    }

    const cred = {
      hash,
      salt,
      claimedAt: now,
      claimedByUserId: adminUser.id,
      claimedByUsername: adminUser.username,
    };
    db.adminCredential = cred;

    return { user: adminUser, cred, welcomeTx, token: signSessionToken(adminUser) };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }

  // Persist admin user, credential, and session to PostgreSQL synchronously when connected
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(result.user);
    const credSaved = await syncAdminCredentialToPostgres(result.cred);
    if (result.welcomeTx) await syncTransactionToPostgres(result.welcomeTx);
    const payload = verifySessionToken(result.token);
    if (payload?.jti) await syncSessionToPostgres(payload.jti, result.user.id, payload.exp);
    if (!userSaved || !credSaved) {
      res.status(500).json({
        error: 'Yönetici hesabı Supabase PostgreSQL\'e yazılamadı. db/schema.sql dosyasının çalıştırıldığını kontrol edin.',
      });
      return;
    }
  }

  setSessionCookie(res, result.token, req);
  res.status(201).json({
    token: result.token,
    user: toPublicUser(result.user),
    adminSetup: getAdminSetupState(),
    dbStatus: getDatabaseStatus(),
    sessionSecretPersistent: isSessionSecretPersistent(),
  });
});

// Admin elevation / login using env ADMIN_PASSCODE (if configured) or claimed scrypt hash
app.post('/api/admin/unlock', rateLimit('admin-unlock', 15, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passcode) {
    res.status(400).json({ error: 'Yönetici şifresi gereklidir.' });
    return;
  }

  const db = loadDb();
  const envPass = getEnvAdminPasscode();

  let valid = false;
  if (envPass.length > 0) {
    valid = constantTimeStringEqual(passcode, envPass);
  } else if (db.adminCredential) {
    valid = verifyPassword(passcode, db.adminCredential.hash, db.adminCredential.salt);
  } else {
    res.status(400).json({ error: 'Yönetici şifresi henüz tanımlanmamış. İlk kurulum formunu kullanın.' });
    return;
  }

  if (!valid) {
    res.status(403).json({ error: 'Yönetici şifresi doğrulanamadı.' });
    return;
  }

  const userId = req.user!.id;
  const updated = await withDbWrite((d) => {
    const found = d.users.find((u) => u.id === userId);
    if (!found) return null;
    found.role = 'admin';
    found.status = 'active';
    found.lastActiveAt = new Date().toISOString();
    return found;
  });

  if (!updated) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }

  const token = signSessionToken(updated);
  if (isPostgresConnected()) {
    await syncUserToPostgres(updated);
    const payload = verifySessionToken(token);
    if (payload?.jti) await syncSessionToPostgres(payload.jti, updated.id, payload.exp);
  }

  const auditEntry: AdminAuditLog = {
    id: newId('aud'),
    adminId: updated.id,
    adminName: updated.username,
    action: 'admin_unlock',
    targetId: updated.id,
    targetName: updated.username,
    note: 'Yönetici oturumu doğrulandı',
    createdAt: new Date().toISOString(),
  };
  await withDbWrite((d) => {
    d.adminAuditLogs.push(auditEntry);
  });
  if (isPostgresConnected()) {
    await syncAuditLogToPostgres(auditEntry);
  }

  setSessionCookie(res, token, req);
  res.json({
    token,
    user: toPublicUser(updated),
  });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const db = loadDb();
  const nowMs = Date.now();
  const activeCutoff = 15 * 60 * 1000;
  const userNameMap = new Map(db.users.map((u) => [u.id, u.username]));

  const activeUsers15m = db.users.filter(
    (u) => nowMs - new Date(u.lastActiveAt).getTime() <= activeCutoff
  ).length;
  const activeGames = Object.values(db.gameStatuses).filter((g) => g.active).length;
  const totalSpins = Object.values(db.gameStatuses).reduce((sum, g) => sum + g.totalSpins, 0);
  const totalChipsInCirculation = db.users.reduce((sum, u) => sum + u.chips, 0);
  const totalChipsAwarded = db.transactions
    .filter((t) => t.amount > 0 && t.type !== 'spin_win')
    .reduce((sum, t) => sum + t.amount, 0);
  const suspendedUsers = db.users.filter((u) => u.status === 'suspended').length;

  const sellers = db.users
    .filter((u) => u.role === 'seller')
    .map(toPublicUser)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const overview: AdminOverview = {
    totalUsers: db.users.length,
    activeUsers15m,
    totalGames: SLOT_GAMES.length,
    activeGames,
    totalSpins,
    totalChipsInCirculation,
    totalChipsAwarded,
    suspendedUsers,
    settings: resolvePublicSettings(db.settings),
    users: db.users.map(toPublicUser).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    sellers,
    sellerTransactions: db.sellerTransactions.slice(-200).reverse(),
    withdrawals: db.withdrawals.slice(-200).reverse(),
    depositOrders: db.depositOrders.slice(-200).reverse(),
    paymentGateway: getPaymentGatewayStatus(),
    gameStatuses: db.gameStatuses,
    recentTransactions: db.transactions
      .slice(-40)
      .reverse()
      .map((t) => ({ ...t, username: userNameMap.get(t.userId) ?? 'Silinmiş Üye' })),
  };

  res.json(overview);
});

app.post('/api/admin/users/:userId/chips', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const targetId = req.params.userId;
  const amount = Number(req.body?.amount);
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
    ? req.body.reason.trim().slice(0, 120)
    : 'Yönetici bakiye güncellemesi';

  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 10000000) {
    res.status(400).json({ error: 'Geçerli ve sıfır olmayan bir tam sayı TL miktarı girin.' });
    return;
  }

  const result = await withDbWrite((db) => {
    if (idempotencyKey && db.idempotencyKeys[idempotencyKey]) {
      const existing = db.idempotencyKeys[idempotencyKey];
      if (existing.actorId === req.user!.id && existing.action === `admin_user_chips:${targetId}`) {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı başka bir işlemde kullanılmış.' as const, status: 409 };
    }

    const target = db.users.find((u) => u.id === targetId);
    if (!target) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const currentBal = target.role === 'seller' ? getSellerStock(target) : target.chips;
    const nextBalance = currentBal + amount;
    if (nextBalance < 0) {
      return { error: 'Kullanıcının bakiyesi sıfırın altına düşürülemez.' as const, status: 400 };
    }
    if (target.role === 'seller') {
      setSellerStock(target, nextBalance);
    } else {
      target.chips = nextBalance;
    }
    const now = new Date().toISOString();
    const tx: ChipTransaction = {
      id: newId('tx'),
      userId: target.id,
      type: amount > 0 ? 'admin_grant' : 'admin_deduct',
      amount,
      balanceAfter: target.chips,
      description: `${reason} (${req.user!.username})`,
      actorId: req.user!.id,
      createdAt: now,
    };
    db.transactions.push(tx);

    const payload = { user: toPublicUser(target), transaction: tx };
    if (idempotencyKey) {
      db.idempotencyKeys[idempotencyKey] = {
        actorId: req.user!.id,
        action: `admin_user_chips:${targetId}`,
        response: payload,
        createdAt: now,
      };
    }
    return { payload, target, tx };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if ('target' in result && result.target) {
    if (isPostgresConnected()) {
      const userSaved = await syncUserToPostgres(result.target);
      if (!userSaved) {
        res.status(500).json({ error: 'Bakiye güncellemesi veritabanına kaydedilemedi.' });
        return;
      }
      if (result.tx) await syncTransactionToPostgres(result.tx);
    }
    res.json(result.payload);
    return;
  }
  res.json(result);
});

// Admin one-time temporary password reset (never stores/logs plaintext, 24h TTL, single-use, forced change)
app.post('/api/admin/users/:userId/reset-password', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const targetId = req.params.userId;
  const admin = req.user!;
  const tempPassword = generateTemporaryPassword(10);
  const expiresAtIso = new Date(Date.now() + TEMP_PASSWORD_TTL_MS).toISOString();
  const nowIso = new Date().toISOString();

  const result = await withDbWrite((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (target.role === 'admin' && target.id !== admin.id) {
      return { error: 'Diğer yönetici hesaplarının şifresi bu araçla sıfırlanamaz.' as const, status: 403 };
    }
    if (target.role === 'admin' && target.id === admin.id) {
      return { error: 'Kendi yönetici şifrenizi Profil → Şifre Değiştir alanından güncelleyin.' as const, status: 400 };
    }

    const { hash, salt } = hashPassword(tempPassword);
    target.tempPasswordHash = hash;
    target.tempPasswordSalt = salt;
    target.tempPasswordExpiresAt = expiresAtIso;
    target.tempPasswordUsed = false;
    target.mustChangePassword = true;
    target.failedLoginAttempts = 0;
    target.lockedUntil = null;
    // Invalidate any previously issued sessions for security
    target.passwordResetAt = nowIso;

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: admin.id,
      adminName: admin.username,
      action: 'admin_temp_password_issued',
      targetId: target.id,
      targetName: target.username,
      // NEVER log plaintext temporary password!
      note: `Tek kullanımlık geçici şifre oluşturuldu (Son geçerlilik: ${expiresAtIso}).`,
      createdAt: nowIso,
    };
    db.adminAuditLogs.push(log);
    return { target, log };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(result.target);
    if (!saved) {
      res.status(500).json({ error: 'Geçici şifre veritabanına kaydedilemedi.' });
      return;
    }
    await syncAuditLogToPostgres(result.log);
  }
  res.json({
    tempPassword,
    expiresAt: expiresAtIso,
    user: toPublicUser(result.target),
    message: 'Tek kullanımlık geçici şifre oluşturuldu. Lütfen bu şifreyi üyeye güvenli şekilde iletin (yalnızca bir kez gösterilir).',
  });
});

// -------------------- Admin Seller Management (Max 3 Sellers) --------------------

app.post('/api/admin/sellers', requireAdmin, async (req: AuthedRequest, res) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawLabel = typeof req.body?.sellerLabel === 'string' ? req.body.sellerLabel.trim().slice(0, 60) : '';
  const initialBalance = req.body?.initialBalance !== undefined ? Number(req.body.initialBalance) : 0;

  if (!/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(rawUsername)) {
    res.status(400).json({ error: 'Satıcı kullanıcı adı 3-24 karakter olmalı ve özel karakter içermemelidir.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) || rawEmail.length > 120) {
    res.status(400).json({ error: 'Geçerli bir satıcı e-posta adresi girin.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Satıcı şifresi en az 6 karakter olmalıdır.' });
    return;
  }
  if (!Number.isFinite(initialBalance) || !Number.isInteger(initialBalance) || initialBalance < 0 || initialBalance > 10000000) {
    res.status(400).json({ error: 'Başlangıç bakiyesi 0 veya pozitif bir tam sayı TL olmalıdır.' });
    return;
  }

  const result = await withDbWrite((db) => {
    const existingSellers = db.users.filter((u) => u.role === 'seller');
    if (existingSellers.length >= MAX_SELLERS) {
      return { error: `Sistemde en fazla ${MAX_SELLERS} satıcı hesabı bulunabilir.` as const, status: 400 };
    }
    const usernameLower = rawUsername.toLowerCase();
    const emailLower = rawEmail.toLowerCase();
    if (db.users.some((u) => u.usernameLower === usernameLower)) {
      return { error: 'Bu kullanıcı adı zaten kullanılıyor.' as const, status: 409 };
    }
    if (db.users.some((u) => u.emailLower === emailLower)) {
      return { error: 'Bu e-posta adresi zaten kayıtlı.' as const, status: 409 };
    }

    const now = new Date().toISOString();
    const { hash, salt } = hashPassword(rawPassword);
    const seller: StoredUser = {
      id: newId('slr'),
      username: rawUsername,
      usernameLower,
      email: rawEmail,
      emailLower,
      passwordHash: hash,
      passwordSalt: salt,
      avatarUrl: 'preset:crown-gold',
      role: 'seller',
      status: 'active',
      chips: initialBalance,
      withdrawableBalance: 0,
      chipStock: initialBalance,
      sellerLabel: rawLabel || `Satıcı #${existingSellers.length + 1}`,
      payoutProfile: null,
      favorites: [],
      createdAt: now,
      lastActiveAt: now,
      lastDailyBonusAt: null,
      totalSpins: 0,
      totalWon: 0,
      totalWagered: 0,
      biggestWin: 0,
    };
    db.users.push(seller);

    if (initialBalance > 0) {
      const tx: SellerTransactionRecord = {
        id: newId('stx'),
        idempotencyKey: `init_${seller.id}`,
        sellerId: seller.id,
        sellerUsername: seller.username,
        type: 'admin_seller_grant',
        amount: initialBalance,
        sellerBalanceAfter: seller.chips,
        note: `Yönetici başlangıç bakiyesi (${req.user!.username})`,
        createdAt: now,
      };
      db.sellerTransactions.push(tx);
      db.transactions.push({
        id: newId('tx'),
        userId: seller.id,
        type: 'admin_grant',
        amount: initialBalance,
        balanceAfter: seller.chips,
        description: `Satıcı başlangıç TL bakiyesi (${req.user!.username})`,
        actorId: req.user!.id,
        createdAt: now,
      });
    }

    return { seller: toPublicUser(seller) };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

app.patch('/api/admin/sellers/:sellerId', requireAdmin, async (req: AuthedRequest, res) => {
  const sellerId = req.params.sellerId;
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : undefined;
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : undefined;
  const rawLabel = typeof req.body?.sellerLabel === 'string' ? req.body.sellerLabel.trim().slice(0, 60) : undefined;
  const rawStatus = req.body?.status;

  if (rawUsername !== undefined && !/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(rawUsername)) {
    res.status(400).json({ error: 'Satıcı kullanıcı adı 3-24 karakter olmalı ve özel karakter içermemelidir.' });
    return;
  }
  if (rawEmail !== undefined && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) || rawEmail.length > 120)) {
    res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
    return;
  }
  if (rawPassword !== undefined && rawPassword.length > 0 && (rawPassword.length < 6 || rawPassword.length > 100)) {
    res.status(400).json({ error: 'Yeni satıcı şifresi en az 6 karakter olmalıdır.' });
    return;
  }
  if (rawStatus !== undefined && rawStatus !== 'active' && rawStatus !== 'suspended') {
    res.status(400).json({ error: 'Geçersiz satıcı durumu.' });
    return;
  }

  const result = await withDbWrite((db) => {
    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller) return { error: 'Satıcı hesabı bulunamadı.' as const, status: 404 };

    if (rawUsername && rawUsername.toLowerCase() !== seller.usernameLower) {
      if (db.users.some((u) => u.usernameLower === rawUsername.toLowerCase() && u.id !== sellerId)) {
        return { error: 'Bu kullanıcı adı zaten kullanılıyor.' as const, status: 409 };
      }
      seller.username = rawUsername;
      seller.usernameLower = rawUsername.toLowerCase();
    }
    if (rawEmail && rawEmail.toLowerCase() !== seller.emailLower) {
      if (db.users.some((u) => u.emailLower === rawEmail.toLowerCase() && u.id !== sellerId)) {
        return { error: 'Bu e-posta adresi zaten kayıtlı.' as const, status: 409 };
      }
      seller.email = rawEmail;
      seller.emailLower = rawEmail.toLowerCase();
    }
    if (rawPassword && rawPassword.length > 0) {
      const { hash, salt } = hashPassword(rawPassword);
      seller.passwordHash = hash;
      seller.passwordSalt = salt;
    }
    if (rawLabel !== undefined) {
      seller.sellerLabel = rawLabel || seller.sellerLabel;
    }
    if (rawStatus === 'active' || rawStatus === 'suspended') {
      seller.status = rawStatus;
    }
    seller.lastActiveAt = new Date().toISOString();
    return { seller: toPublicUser(seller) };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.post('/api/admin/sellers/:sellerId/balance', requireAdmin, async (req: AuthedRequest, res) => {
  const sellerId = req.params.sellerId;
  const amount = Number(req.body?.amount);
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : 'Yönetici satıcı bakiye işlemi';

  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçersiz işlem doğrulama anahtarı.' });
    return;
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 10000000) {
    res.status(400).json({ error: 'Geçerli ve sıfır olmayan bir tam sayı TL tutarı girin.' });
    return;
  }

  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === req.user!.id && existing.action === `admin_seller_bal:${sellerId}`) {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller) return { error: 'Satıcı hesabı bulunamadı.' as const, status: 404 };

    const nextStock = getSellerStock(seller) + amount;
    if (nextStock < 0) {
      return { error: 'Satıcı çip stoğu sıfırın altına düşürülemez.' as const, status: 400 };
    }

    setSellerStock(seller, nextStock);
    const now = new Date().toISOString();
    const tx: SellerTransactionRecord = {
      id: newId('stx'),
      idempotencyKey,
      sellerId: seller.id,
      sellerUsername: seller.username,
      type: amount > 0 ? 'admin_seller_grant' : 'admin_seller_deduct',
      amount,
      sellerBalanceAfter: seller.chips,
      note: `${note} (${req.user!.username})`,
      createdAt: now,
    };
    db.sellerTransactions.push(tx);
    db.transactions.push({
      id: newId('tx'),
      userId: seller.id,
      type: amount > 0 ? 'admin_grant' : 'admin_deduct',
      amount,
      balanceAfter: seller.chips,
      description: `${note} (${req.user!.username})`,
      actorId: req.user!.id,
      createdAt: now,
    });

    const payload = { seller: toPublicUser(seller), transaction: tx };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: req.user!.id,
      action: `admin_seller_bal:${sellerId}`,
      response: payload,
      createdAt: now,
    };
    return payload;
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
});

// -------------------- Member Wallet, Verified 3D Card Deposit Orders, Withdrawals & Payout Profile --------------------

app.get('/api/wallet/overview', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  const me = req.user!;
  if (expireStaleDepositOrders(db.depositOrders)) {
    await withDbWrite((d) => {
      expireStaleDepositOrders(d.depositOrders);
    });
  }

  const myWithdrawals = db.withdrawals
    .filter((w) => w.userId === me.id)
    .slice(-100)
    .reverse();

  const myDepositOrders = db.depositOrders
    .filter((o) => o.userId === me.id)
    .slice(-50)
    .reverse();

  const sellers: PublicSellerDirectoryItem[] = db.users
    .filter((u) => u.role === 'seller' && u.status === 'active')
    .map((u) => ({
      id: u.id,
      username: u.username,
      sellerLabel: u.sellerLabel || 'Yetkili Satıcı',
    }))
    .sort((a, b) => a.sellerLabel.localeCompare(b.sellerLabel, 'tr'));

  res.json({
    user: toPublicUser(me),
    withdrawalLimits: WITHDRAWAL_LIMITS,
    minMemberChipSell: MIN_MEMBER_CHIP_SELL,
    withdrawableWinRate: WITHDRAWABLE_WIN_RATE,
    sellers,
    withdrawals: myWithdrawals,
    depositOrders: myDepositOrders,
    paymentGateway: getPaymentGatewayStatus(),
  });
});

app.put('/api/me/payout-profile', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().slice(0, 80) : '';
  const rawIban = typeof req.body?.iban === 'string' ? req.body.iban.replace(/\s+/g, '').toUpperCase() : '';
  if (fullName.length < 3) {
    res.status(400).json({ error: 'Geçerli bir ad soyad veya hesap etiketi girin.' });
    return;
  }
  const isTrc = /^T[A-Z0-9]{20,40}$/.test(rawIban);
  const isIban = /^TR\d{24}$/.test(rawIban);
  if (!isIban && !isTrc) {
    res.status(400).json({ error: 'Geçerli bir örnek TR IBAN (TR + 24 rakam) veya TRC20 adres etiketi girin.' });
    return;
  }
  const masked = isIban ? maskIban(rawIban) : `${rawIban.slice(0, 4)} **** **** ${rawIban.slice(-4)}`;
  const outcome = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    user.payoutProfile = {
      fullName,
      maskedIban: masked,
      updatedAt: new Date().toISOString(),
    };
    return user;
  });
  if (!outcome) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  if (isPostgresConnected()) await syncUserToPostgres(outcome);
  res.json({ user: toPublicUser(outcome) });
});

// Legacy self-approving 3D Demo OTP routes are permanently disabled (never credit without verified payment)
app.post('/api/wallet/deposit/init', (_req, res) => {
  res.status(410).json({
    error: 'Otomatik demo 3D bakiye ekleme kapatıldı. Ödeme onaylanmadan TL eklenmez. Lütfen yeni yükleme talebi oluşturun.',
  });
});

app.post('/api/wallet/deposit/confirm', (_req, res) => {
  res.status(410).json({
    error: 'Manuel kodla bakiye ekleme kapatıldı. TL yalnızca yönetici onayı sonrası eklenir.',
  });
});

// Step 1: Create a strict pending_payment virtual top-up order (adds 0 TL until admin confirms!)
app.post('/api/wallet/deposit/orders', rateLimit('deposit-order', 25, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const amount = validateDepositAmount(req.body?.amount);
  if (!amount.ok) {
    res.status(400).json({ error: amount.error });
    return;
  }
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : '';
  const idempotencyKey =
    typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim().length >= 8
      ? req.body.idempotencyKey.trim().slice(0, 80)
      : newId('depkey');

  const outcome = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);
    const existing = db.depositOrders.find((o) => o.idempotencyKey === idempotencyKey && o.userId === userId);
    if (existing) return { order: existing, duplicate: true };
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    const nowMs = Date.now();
    const order: DepositOrder = {
      id: newId('ord'),
      orderCode: generateOrderCode(),
      idempotencyKey,
      userId,
      username: user.username,
      amount: amount.amount,
      currency: 'TRY',
      note: note || 'ROYALORA VİP Mağaza sanal yükleme talebi (yönetici onayı gerektirir).',
      status: 'pending_payment',
      gatewayProvider: 'Yönetici Onaylı Sanal Talep',
      checkoutUrl: null,
      credited: false,
      createdAt: new Date(nowMs).toISOString(),
      updatedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + DEPOSIT_ORDER_TTL_MS).toISOString(),
    };
    db.depositOrders.push(order);
    return { order, duplicate: false };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  res.status(201).json({
    order: outcome.order,
    paymentGateway: getPaymentGatewayStatus(),
    duplicate: outcome.duplicate,
    message:
      'Sanal yükleme talebiniz oluşturuldu (Onay Bekliyor). Bu aşamada hesabınıza bakiye eklenmez; yönetici onayı gerekir.',
  });
});

// Check current status of player's own deposit order (READ-ONLY — NEVER credits!)
app.get('/api/wallet/deposit/orders/:orderId', requireAuth, async (req: AuthedRequest, res) => {
  const orderId = req.params.orderId;
  const userId = req.user!.id;

  const result = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);
    const order = db.depositOrders.find((o) => o.id === orderId && o.userId === userId);
    const user = db.users.find((u) => u.id === userId);
    if (!order || !user) return null;
    return { order, user: toPublicUser(user) };
  });

  if (!result) {
    res.status(404).json({ error: 'Ödeme siparişi bulunamadı.' });
    return;
  }
  res.json(result);
});

// Player can cancel an unpaid pending order (NEVER credits!)
app.post('/api/wallet/deposit/orders/:orderId/cancel', requireAuth, async (req: AuthedRequest, res) => {
  const orderId = req.params.orderId;
  const userId = req.user!.id;

  const result = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);
    const order = db.depositOrders.find((o) => o.id === orderId && o.userId === userId);
    if (!order) return { error: 'Ödeme siparişi bulunamadı.' as const, status: 404 };

    const check = evaluateOrderTransition(order, {
      status: 'cancelled',
      failureReason: 'Kullanıcı tarafından iptal edildi. Hesaba TL eklenmedi.',
      verifiedBy: 'user',
    });
    if (!check.ok) return { error: check.error, status: check.statusCode };

    if (!check.duplicate) {
      order.status = check.nextStatus;
      order.failureReason = check.failureReason;
      order.updatedAt = new Date().toISOString();
    }
    return { order };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
});

// Signed server-to-server payment gateway webhook (HMAC-SHA256 + timestamp replay check)
// Credits TL strictly when signature is valid, status === 'paid', amount & TRY match, and gatewayRef is present.
app.post('/api/webhooks/payment', rateLimit('payment-webhook', 120, 15 * 60 * 1000), (_req, res) => {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
});

// Admin manual payment verification (for external POS / bank receipt confirmation)
// Strictly requires external paymentRef when marking paid, and NEVER credits on mark_failed.
app.post('/api/admin/deposits/:orderId/decision', requireAdmin, (_req, res) => {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
});

// Member withdrawal request from withdrawableBalance (strictly admin/seller approved, virtual/demo TL)
app.post('/api/wallet/withdraw', rateLimit('wallet-withdraw', 25, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const amount = Math.round(Number(req.body?.amount ?? 0));
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : '';
  const idempotencyKey =
    typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim().length >= 8
      ? req.body.idempotencyKey.trim().slice(0, 80)
      : newId('wdrkey');

  if (!(WITHDRAWAL_LIMITS as readonly number[]).includes(amount)) {
    res.status(400).json({ error: `Geçerli bir çekim tutarı seçin: ${WITHDRAWAL_LIMITS.join(', ')} TL` });
    return;
  }

  const outcome = await withDbWrite((db) => {
    const existing = db.withdrawals.find((w) => w.idempotencyKey === idempotencyKey && w.userId === userId);
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };
    if (existing) {
      return { user: toPublicUser(user), withdrawal: existing, duplicate: true, rawUser: null, tx: null };
    }
    if (!user.payoutProfile) {
      return { error: 'Lütfen önce ödeme profili (IBAN / TRC20 etiketi) kaydedin.' as const, status: 400 };
    }
    const available = Math.max(0, Math.round(user.withdrawableBalance ?? 0));
    if (available < amount) {
      return {
        error: `Yetersiz çekilebilir bakiye. Mevcut: ${available.toLocaleString('tr-TR')} TL`,
        status: 400,
      };
    }
    const now = new Date().toISOString();
    user.withdrawableBalance = available - amount;
    const withdrawal: WithdrawalRequest = {
      id: newId('wdr'),
      idempotencyKey,
      userId,
      username: user.username,
      amount,
      fullName: user.payoutProfile.fullName,
      maskedIban: user.payoutProfile.maskedIban,
      status: 'pending',
      note: note || 'ROYALORA VİP sanal çekim talebi (yönetici / bayi onayı gerekir).',
      createdAt: now,
      updatedAt: now,
    };
    db.withdrawals.push(withdrawal);
    const tx: ChipTransaction = {
      id: newId('tx'),
      userId,
      type: 'withdraw_request',
      amount: -amount,
      balanceAfter: user.chips,
      description: `Sanal çekim talebi oluşturuldu (${amount.toLocaleString('tr-TR')} TL · Onay Bekliyor)`,
      createdAt: now,
    };
    db.transactions.push(tx);
    return { user: toPublicUser(user), withdrawal, duplicate: false, rawUser: user, tx };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected() && outcome.rawUser) {
    await syncUserToPostgres(outcome.rawUser);
    if (outcome.tx) await syncTransactionToPostgres(outcome.tx);
  }
  res.status(201).json({
    user: outcome.user,
    withdrawal: outcome.withdrawal,
    duplicate: outcome.duplicate,
  });
});

// Member sells chips (from withdrawableBalance, min 200 TL) to an authorized active seller
app.post('/api/wallet/sell-to-seller', rateLimit('sell-to-seller', 30, 15 * 60 * 1000), requireAuth, (_req, res) => {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
});

// -------------------- Seller Panel Routes (Strict Isolation & Dedicated Chip Stock) --------------------

app.get('/api/seller/overview', requireSeller, (req: AuthedRequest, res) => {
  const seller = req.user!;
  const db = loadDb();

  const allMyTransactions = db.sellerTransactions.filter((t) => t.sellerId === seller.id);
  const myTransactions = allMyTransactions.slice(-150).reverse();

  const totalSoldToMembers = allMyTransactions
    .filter((t) => t.type === 'seller_sell_to_member' || t.type === 'seller_transfer')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBoughtFromMembers = allMyTransactions
    .filter((t) => t.type === 'seller_buy_from_member' || t.type === 'withdraw_approved')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalPurchased = allMyTransactions
    .filter((t) => t.type === 'seller_purchase' || t.type === 'admin_seller_grant')
    .reduce((sum, t) => sum + t.amount, 0);
  const transferCount = allMyTransactions.filter(
    (t) => t.type === 'seller_sell_to_member' || t.type === 'seller_buy_from_member' || t.type === 'seller_transfer'
  ).length;

  // Expose ONLY regular member accounts with minimal safe fields (never email, password, IBAN, or other sellers/admins)
  const members = db.users
    .filter((u) => u.role === 'user')
    .map((u) => ({
      id: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      status: u.status,
      chips: u.chips,
      withdrawableBalance: Math.max(0, Math.round(u.withdrawableBalance ?? 0)),
    }))
    .sort((a, b) => a.username.localeCompare(b.username, 'tr'));

  // Withdrawals visible to sellers: ALL pending requests + requests handled by THIS seller only
  const withdrawals = db.withdrawals
    .filter((w) => w.status === 'pending' || w.handledBySellerId === seller.id)
    .slice(-150)
    .reverse();

  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'pending').length;

  const stock = getSellerStock(seller);
  const overview: SellerOverview = {
    seller: toPublicUser(seller),
    chipStock: stock,
    totalSoldToMembers,
    totalBoughtFromMembers,
    totalTransferred: totalSoldToMembers,
    totalPurchased,
    transferCount,
    pendingWithdrawalsCount,
    members,
    withdrawals,
    transactions: myTransactions,
  };
  res.json(overview);
});

// Self-minting chip purchase disabled — ONLY main admin can freely add/deduct seller chip stock!
app.post('/api/seller/purchase', requireSeller, (_req, res) => {
  res.status(403).json({
    error: 'Satıcı çip stoğu ekleme ve düşürme işlemleri yalnızca ana yönetici hesabına açıktır.',
  });
});

// Shared handler: Seller SELLS TL to member (Üyeye TL Sat / Üye Çip Alışı)
// Seller chipStock DECREASES, Member chips balance INCREASES
async function handleSellerSellToMember(_req: AuthedRequest, res: Response) {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
}

app.post('/api/seller/sell-to-member', rateLimit('seller-sell', 60, 15 * 60 * 1000), requireSeller, handleSellerSellToMember);
app.post('/api/seller/transfer', rateLimit('seller-transfer', 60, 15 * 60 * 1000), requireSeller, handleSellerSellToMember);

// Seller BUYS TL/chips FROM member (Üyeden TL Satın Al / Üye Çip Satışı — Min 200 TL from withdrawableBalance or chips)
// Member balance DECREASES, Seller chipStock INCREASES
app.post('/api/seller/buy-from-member', rateLimit('seller-buy', 60, 15 * 60 * 1000), requireSeller, (_req, res) => {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
});

// Seller approves or rejects a pending member withdrawal request
app.post('/api/seller/withdrawals/:withdrawalId/decision', rateLimit('seller-wdr', 40, 15 * 60 * 1000), requireSeller, (_req, res) => {
  res.status(403).json({ error: SOCIAL_ONLY_DISABLED_MESSAGE, code: 'SOCIAL_ONLY_MODE' });
});

app.get('/api/admin/security', requireAdmin, (_req, res) => {
  const db = loadDb();
  const flaggedUsers = db.users
    .filter(
      (u) =>
        (u.riskScore ?? 0) > 0 ||
        u.status === 'under_review' ||
        u.status === 'suspended' ||
        u.status === 'banned' ||
        u.status === 'pending_verification'
    )
    .sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0))
    .map(toPublicUser);

  const overview: AdminSecurityOverview = {
    dbStatus: getDatabaseStatus(),
    emailStatus: getEmailStatus(),
    sessionSecretPersistent: isSessionSecretPersistent(),
    flaggedUsers,
    welcomeBonusGrants: [...db.welcomeBonusGrants]
      .sort((a, b) => b.grantedAt.localeCompare(a.grantedAt))
      .slice(0, 200),
    appeals: [...db.accountAppeals].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200),
    riskSignals: [...db.riskSignals].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200),
    auditLogs: [...db.adminAuditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 200),
    stats: {
      pendingVerification: db.users.filter((u) => u.status === 'pending_verification').length,
      underReview: db.users.filter((u) => u.status === 'under_review').length,
      suspended: db.users.filter((u) => u.status === 'suspended').length,
      banned: db.users.filter((u) => u.status === 'banned').length,
      pendingAppeals: db.accountAppeals.filter((a) => a.status === 'pending').length,
      totalBonusGrants: db.welcomeBonusGrants.length,
    },
  };
  res.json(overview);
});

app.patch('/api/admin/users/:userId/review', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const targetId = req.params.userId;
  const nextStatus = req.body?.status as AccountStatus;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
  const confirmPermanentBan = Boolean(req.body?.confirmPermanentBan);

  if (!['active', 'under_review', 'suspended', 'banned'].includes(nextStatus)) {
    res.status(400).json({ error: 'Geçersiz güvenlik durumu.' });
    return;
  }
  if (targetId === req.user!.id && nextStatus !== 'active') {
    res.status(400).json({ error: 'Kendi yönetici hesabınızı kısıtlayamazsınız.' });
    return;
  }
  if (nextStatus === 'banned' && !confirmPermanentBan) {
    res.status(400).json({ error: 'Kalıcı kapatma işlemi için açık yönetici onayı (confirmPermanentBan) zorunludur.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const result = await withDbWrite((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return null;
    if (target.role === 'admin' && nextStatus !== 'active') {
      return { protectedAdmin: true as const };
    }
    target.status = nextStatus;
    target.reviewStatus =
      nextStatus === 'active'
        ? 'cleared'
        : nextStatus === 'under_review'
          ? 'under_review'
          : 'restricted';
    target.restrictionReason = nextStatus === 'active' ? null : reason || target.restrictionReason || `Yönetici işlemi: ${nextStatus}`;

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: req.user!.id,
      adminName: req.user!.username,
      action: `user_status_${nextStatus}`,
      targetId: target.id,
      targetName: target.username,
      note: reason || `Durum "${nextStatus}" olarak güncellendi.`,
      createdAt: nowIso,
    };
    db.adminAuditLogs.push(log);
    return { target, log };
  });

  if (!result) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  if ('protectedAdmin' in result) {
    res.status(403).json({ error: 'Korumalı yönetici hesabı kısıtlanamaz veya kapatılamaz.' });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(result.target);
    if (!userSaved) {
      res.status(500).json({ error: 'Kullanıcı durumu veritabanına kaydedilemedi.' });
      return;
    }
    await syncAuditLogToPostgres(result.log);
  }
  res.json({ user: toPublicUser(result.target), auditLog: result.log });
});

app.post('/api/admin/appeals/:appealId/resolve', requireAdmin, async (req: AuthedRequest, res) => {
  const appealId = req.params.appealId;
  const decision = req.body?.decision;
  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 400) : '';
  if (decision !== 'approved' && decision !== 'rejected') {
    res.status(400).json({ error: 'Karar "approved" veya "rejected" olmalıdır.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const result = await withDbWrite((db) => {
    const appeal = db.accountAppeals.find((a) => a.id === appealId);
    if (!appeal) return { error: 'İtiraz kaydı bulunamadı.' as const, status: 404 };
    if (appeal.status !== 'pending') {
      return { error: 'Bu itiraz daha önce sonuçlandırılmış.' as const, status: 409 };
    }
    appeal.status = decision;
    appeal.adminNote = adminNote || null;
    appeal.resolvedBy = req.user!.username;
    appeal.resolvedAt = nowIso;

    let restoredUser: StoredUser | null = null;
    if (decision === 'approved') {
      const user = db.users.find((u) => u.id === appeal.userId);
      if (user) {
        user.status = 'active';
        user.reviewStatus = 'cleared';
        user.restrictionReason = null;
        restoredUser = user;
      }
    }

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: req.user!.id,
      adminName: req.user!.username,
      action: `appeal_${decision}`,
      targetId: appeal.userId,
      targetName: appeal.username,
      note: adminNote || (decision === 'approved' ? 'İtiraz onaylandı, hesap açıldı.' : 'İtiraz reddedildi.'),
      createdAt: nowIso,
    };
    db.adminAuditLogs.push(log);
    return { appeal, restoredUser, log };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if (isPostgresConnected()) {
    if (result.restoredUser) {
      const userSaved = await syncUserToPostgres(result.restoredUser);
      if (!userSaved) {
        res.status(500).json({ error: 'Kullanıcı durumu veritabanına kaydedilemedi.' });
        return;
      }
    }
    await syncAppealToPostgres(result.appeal);
    await syncAuditLogToPostgres(result.log);
  }
  res.json({ appeal: result.appeal, user: result.restoredUser ? toPublicUser(result.restoredUser) : null });
});

app.patch('/api/admin/users/:userId/status', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const targetId = req.params.userId;
  const status = req.body?.status;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Geçersiz hesap durumu.' });
    return;
  }
  if (targetId === req.user!.id && status === 'suspended') {
    res.status(400).json({ error: 'Kendi yönetici hesabınızı askıya alamazsınız.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const result = await withDbWrite((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return null;
    if (target.role === 'admin' && status !== 'active') {
      return { protectedAdmin: true as const };
    }
    target.status = status;
    target.reviewStatus = status === 'active' ? 'cleared' : 'restricted';
    target.restrictionReason = status === 'active' ? null : reason || 'Hesabınız yönetici tarafından geçici olarak askıya alınmıştır.';
    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: req.user!.id,
      adminName: req.user!.username,
      action: `user_status_${status}`,
      targetId: target.id,
      targetName: target.username,
      note: target.restrictionReason || 'Hesap yeniden açıldı.',
      createdAt: nowIso,
    };
    db.adminAuditLogs.push(log);
    return { target, log };
  });

  if (!result) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  if ('protectedAdmin' in result) {
    res.status(403).json({ error: 'Korumalı yönetici hesabı askıya alınamaz.' });
    return;
  }
  if (isPostgresConnected()) {
    const userSaved = await syncUserToPostgres(result.target);
    if (!userSaved) {
      res.status(500).json({ error: 'Kullanıcı durumu veritabanına kaydedilemedi.' });
      return;
    }
    await syncAuditLogToPostgres(result.log);
  }
  res.json({ user: toPublicUser(result.target) });
});

app.patch('/api/admin/users/:userId/role', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const targetId = req.params.userId;
  const requestedRole = typeof req.body?.role === 'string' ? req.body.role : '';
  const nowIso = new Date().toISOString();

  const result = await withDbWrite((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return { error: 'Kullanıcı bulunamadı.' as const, status: 404 };

    const check = isSafeSellerRoleToggle(req.user!.id, target.id, target.role, requestedRole);
    if (!check.ok) {
      return { error: check.error, status: check.status };
    }

    if (check.role === 'seller' && target.role !== 'seller') {
      const sellerCount = db.users.filter((u) => u.role === 'seller').length;
      if (sellerCount >= MAX_SELLERS) {
        return {
          error: `Sistemde en fazla ${MAX_SELLERS} satıcı hesabı bulunabilir.` as const,
          status: 400,
        };
      }
      target.role = 'seller';
      target.chipStock = Math.max(0, Math.round(target.chips ?? 0));
      target.sellerLabel = target.sellerLabel || `Satıcı #${sellerCount + 1}`;
    } else if (check.role === 'user' && target.role === 'seller') {
      target.role = 'user';
      target.chips = Math.max(0, Math.round(target.chipStock ?? target.chips ?? 0));
      target.chipStock = undefined;
    }

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: req.user!.id,
      adminName: req.user!.username,
      action: `user_role_${check.role}`,
      targetId: target.id,
      targetName: target.username,
      note:
        check.role === 'seller'
          ? 'Çip satıcısı yetkisi verildi.'
          : 'Çip satıcısı yetkisi kaldırıldı.',
      createdAt: nowIso,
    };
    db.adminAuditLogs.push(log);
    return { target, log };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  if (isPostgresConnected()) {
    const saved = await syncUserToPostgres(result.target);
    if (!saved) {
      res.status(500).json({ error: 'Yetki değişikliği veritabanına kaydedilemedi.' });
      return;
    }
    await syncAuditLogToPostgres(result.log);
  }
  res.json({ user: toPublicUser(result.target) });
});

app.patch('/api/admin/games/:gameId', requireAdmin, async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const gameId = req.params.gameId;
  const active = req.body?.active;
  if (!GAME_MAP[gameId] && !SPECIAL_GAME_MAP[gameId]) {
    res.status(404).json({ error: 'Oyun bulunamadı.' });
    return;
  }
  if (typeof active !== 'boolean') {
    res.status(400).json({ error: 'Geçersiz oyun durumu.' });
    return;
  }

  const gameStatus = await withDbWrite((db) => {
    const current = db.gameStatuses[gameId] ?? { id: gameId, active: true, totalSpins: 0 };
    current.active = active;
    db.gameStatuses[gameId] = current;
    return current;
  });

  if (isPostgresConnected()) {
    await syncGameStatusToPostgres(gameStatus);
  }
  res.json({ gameStatus });
});

app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const body = req.body ?? {};
  let normalizedTelegram: string | undefined;
  if (body.supportTelegram !== undefined) {
    const tg = normalizeTelegramSupportUrl(typeof body.supportTelegram === 'string' ? body.supportTelegram : '');
    if (!tg.valid) {
      res.status(400).json({ error: tg.error ?? 'Geçersiz Telegram destek adresi.' });
      return;
    }
    normalizedTelegram = tg.handle ?? '';
  }

  const result = await withDbWrite((db) => {
    if (typeof body.siteAnnouncement === 'string') {
      db.settings.siteAnnouncement = body.siteAnnouncement.trim().slice(0, 240);
    }
    if (typeof body.entertainmentNotice === 'string') {
      db.settings.entertainmentNotice = body.entertainmentNotice.trim().slice(0, 320);
    }
    if (typeof body.maintenanceMode === 'boolean') {
      db.settings.maintenanceMode = body.maintenanceMode;
    }
    if (normalizedTelegram !== undefined) {
      db.settings.supportTelegram = normalizedTelegram;
    }
    if (body.welcomeChips !== undefined) {
      const val = Number(body.welcomeChips);
      if (Number.isInteger(val) && val >= 0 && val <= 1000000) {
        db.settings.welcomeChips = val;
      }
    }
    if (body.dailyBonusChips !== undefined) {
      const val = Number(body.dailyBonusChips);
      if (Number.isInteger(val) && val >= 0 && val <= 500000) {
        db.settings.dailyBonusChips = val;
      }
    }
    if (body.minBet !== undefined) {
      const val = Number(body.minBet);
      if (Number.isInteger(val) && val >= 1 && val <= 10000) {
        db.settings.minBet = val;
      }
    }
    if (body.maxBet !== undefined) {
      const val = Number(body.maxBet);
      if (Number.isInteger(val) && val >= db.settings.minBet && val <= 100000) {
        db.settings.maxBet = val;
      }
    }
    return db.settings;
  });

  if (isPostgresConnected()) {
    const saved = await syncSettingsToPostgres(result);
    if (!saved) {
      res.status(500).json({ error: 'Ayarlar Supabase PostgreSQL veritabanına kaydedilemedi.' });
      return;
    }
  }

  res.json({ settings: resolvePublicSettings(result) });
});

// -------------------- Chip Sellers Directory, Applications, Private Messaging & Abuse Reports --------------------

app.get('/api/sellers/directory', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const approvedMap = new Map<string, SellerApplication>();
  for (const appRec of db.sellerApplications) {
    if (appRec.status === 'approved') {
      const prev = approvedMap.get(appRec.userId);
      if (!prev || (appRec.reviewedAt ?? appRec.createdAt) > (prev.reviewedAt ?? prev.createdAt)) {
        approvedMap.set(appRec.userId, appRec);
      }
    }
  }
  const sellers: ApprovedSellerProfile[] = db.users
    .filter((u) => isApprovedActiveSeller(u))
    .map((u) => {
      const approvedApp = approvedMap.get(u.id);
      return {
        id: u.id,
        username: u.username,
        sellerLabel: u.sellerLabel || approvedApp?.displayName || u.username,
        description: approvedApp?.description || 'Admin tarafından onaylı çip satıcısı.',
        contactStatus: 'available',
        approvedAt: approvedApp?.reviewedAt || u.createdAt,
        avatarUrl: u.avatarUrl,
      };
    });
  res.json({ sellers, currentUserId: req.user!.id });
});

app.get('/api/sellers/my-application', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const apps = db.sellerApplications
    .filter((a) => a.userId === req.user!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ application: apps[0] ?? null });
});

app.post('/api/sellers/apply', rateLimit('seller-apply', 5, 60 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const user = req.user!;
  if (user.role === 'admin') {
    res.status(400).json({ error: 'Yönetici hesabı çip satıcısı başvurusu yapamaz.' });
    return;
  }
  if (user.role === 'seller' && user.status === 'active') {
    res.status(400).json({ error: 'Hesabınız zaten onaylı çip satıcısıdır.' });
    return;
  }
  const displayName = sanitizeChatBody(req.body?.displayName).slice(0, 60);
  const description = sanitizeChatBody(req.body?.description).slice(0, 400);
  const contactInfo = sanitizeChatBody(req.body?.contactInfo).slice(0, 120);
  if (displayName.length < 2 || description.length < 10 || contactInfo.length < 3) {
    res.status(400).json({ error: 'Satıcı adı, açıklama (en az 10 karakter) ve iletişim bilgisi gereklidir.' });
    return;
  }

  const outcome = await withDbWrite((db) => {
    const existingPending = db.sellerApplications.find((a) => a.userId === user.id && a.status === 'pending');
    if (existingPending) {
      return { error: 'Zaten incelemede olan bir satıcı başvurunuz bulunuyor.' as const, status: 409 };
    }
    const appRec: SellerApplication = {
      id: newId('sapp'),
      userId: user.id,
      username: user.username,
      displayName,
      description,
      contactInfo,
      status: 'pending',
      adminNote: null,
      reviewedBy: null,
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    };
    db.sellerApplications.push(appRec);
    return { application: appRec };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncSellerApplicationToPostgres(outcome.application);
  }
  res.status(201).json({ application: outcome.application });
});

app.get('/api/messages/unread-count', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const userId = req.user!.id;
  const unreadCount = db.chatMessages.filter((m) => m.recipientId === userId && !m.readAt).length;
  res.json({ unreadCount });
});

app.get('/api/messages/conversations', requireAuth, (req: AuthedRequest, res) => {
  const db = loadDb();
  const userId = req.user!.id;
  const userMap = new Map(db.users.map((u) => [u.id, u]));
  const grouped = new Map<string, ChatConversationSummary>();

  for (const m of db.chatMessages) {
    if (m.memberId !== userId && m.sellerId !== userId) continue;
    const partnerId = m.memberId === userId ? m.sellerId : m.memberId;
    const partner = userMap.get(partnerId);
    const existing = grouped.get(m.conversationId);
    const isUnread = m.recipientId === userId && !m.readAt;
    if (!existing) {
      grouped.set(m.conversationId, {
        conversationId: m.conversationId,
        partnerId,
        partnerUsername: partner?.username || (m.senderId === partnerId ? m.senderUsername : 'Kullanıcı'),
        partnerRole: partner?.role || 'user',
        partnerLabel: partner?.sellerLabel,
        lastMessageBody: m.body,
        lastMessageAt: m.createdAt,
        unreadCount: isUnread ? 1 : 0,
      });
    } else {
      if (m.createdAt >= existing.lastMessageAt) {
        existing.lastMessageBody = m.body;
        existing.lastMessageAt = m.createdAt;
      }
      if (isUnread) existing.unreadCount += 1;
    }
  }

  const conversations = Array.from(grouped.values()).sort((a, b) =>
    b.lastMessageAt.localeCompare(a.lastMessageAt)
  );
  res.json({ conversations });
});

app.get('/api/messages/thread/:partnerId', requireAuth, async (req: AuthedRequest, res) => {
  const db = loadDb();
  const user = req.user!;
  const partnerId = String(req.params.partnerId ?? '').trim();
  const partner = db.users.find((u) => u.id === partnerId);
  if (!partner) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }

  const pairCheck = canUsersExchangeDirectMessages(user, partner);
  const existingConvMessages = db.chatMessages.filter(
    (m) =>
      (m.memberId === user.id && m.sellerId === partner.id) ||
      (m.memberId === partner.id && m.sellerId === user.id)
  );
  if (!pairCheck.ok && existingConvMessages.length === 0) {
    res.status(403).json({ error: pairCheck.error });
    return;
  }

  const conversationId = pairCheck.ok
    ? buildConversationId(pairCheck.memberId, pairCheck.sellerId)
    : existingConvMessages[0].conversationId;

  const now = new Date().toISOString();
  let markedAny = false;
  await withDbWrite((d) => {
    for (const msg of d.chatMessages) {
      if (msg.conversationId === conversationId && msg.recipientId === user.id && !msg.readAt) {
        msg.readAt = now;
        markedAny = true;
      }
    }
  });
  if (markedAny && isPostgresConnected()) {
    await markConversationReadInPostgres(conversationId, user.id, now);
  }

  const messages = loadDb()
    .chatMessages.filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-150);

  res.json({
    conversationId,
    partner: {
      id: partner.id,
      username: partner.username,
      role: partner.role,
      sellerLabel: partner.sellerLabel,
      status: partner.status,
    },
    canReply: pairCheck.ok,
    messages,
  });
});

app.post('/api/messages/send', rateLimit('chat-send', 40, 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const sender = req.user!;
  const recipientId = typeof req.body?.recipientId === 'string' ? req.body.recipientId.trim() : '';
  const body = sanitizeChatBody(req.body?.body).slice(0, 600);

  if (!recipientId || body.length === 0) {
    res.status(400).json({ error: 'Alıcı ve mesaj içeriği gereklidir.' });
    return;
  }

  const outcome = await withDbWrite((db) => {
    const recipient = db.users.find((u) => u.id === recipientId);
    if (!recipient) return { error: 'Alıcı kullanıcı bulunamadı.' as const, status: 404 };
    const pairCheck = canUsersExchangeDirectMessages(sender, recipient);
    if (!pairCheck.ok) return { error: pairCheck.error, status: 403 };

    const conversationId = buildConversationId(pairCheck.memberId, pairCheck.sellerId);
    const msg: ChatMessage = {
      id: newId('msg'),
      conversationId,
      memberId: pairCheck.memberId,
      sellerId: pairCheck.sellerId,
      senderId: sender.id,
      senderUsername: sender.username,
      senderRole: sender.role,
      recipientId: recipient.id,
      body,
      readAt: null,
      createdAt: new Date().toISOString(),
    };
    db.chatMessages.push(msg);
    return { message: msg };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncChatMessageToPostgres(outcome.message);
  }
  res.status(201).json({ message: outcome.message });
});

app.post('/api/messages/report', rateLimit('chat-report', 10, 60 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const reporter = req.user!;
  const reportedUserId = typeof req.body?.reportedUserId === 'string' ? req.body.reportedUserId.trim() : '';
  const conversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';
  const messageId = typeof req.body?.messageId === 'string' ? req.body.messageId.trim() : null;
  const reason = sanitizeChatBody(req.body?.reason).slice(0, 500);

  if (!reportedUserId || !conversationId || reason.length < 5) {
    res.status(400).json({ error: 'Şikâyet için kullanıcı, sohbet ve en az 5 karakterlik açıklama gereklidir.' });
    return;
  }

  const outcome = await withDbWrite((db) => {
    const reported = db.users.find((u) => u.id === reportedUserId);
    if (!reported) return { error: 'Şikâyet edilen kullanıcı bulunamadı.' as const, status: 404 };
    const isParticipant = db.chatMessages.some(
      (m) => m.conversationId === conversationId && (m.memberId === reporter.id || m.sellerId === reporter.id)
    );
    if (!isParticipant && reporter.role !== 'admin') {
      return { error: 'Yalnızca katılımcısı olduğunuz sohbetleri şikâyet edebilirsiniz.' as const, status: 403 };
    }
    const rep: AbuseReport = {
      id: newId('abrp'),
      reporterId: reporter.id,
      reporterUsername: reporter.username,
      reportedUserId: reported.id,
      reportedUsername: reported.username,
      conversationId,
      messageId: messageId || null,
      reason,
      status: 'pending',
      adminNote: null,
      resolvedBy: null,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };
    db.abuseReports.push(rep);
    return { report: rep };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncAbuseReportToPostgres(outcome.report);
  }
  res.status(201).json({ report: outcome.report });
});

// Admin Marketplace Management (Seller Applications, Seller Suspend/Reactivate, Abuse Reports, Audit Logs)

app.get('/api/admin/marketplace', requireAdmin, (_req, res) => {
  const db = loadDb();
  const overview: AdminMarketplaceOverview = {
    applications: [...db.sellerApplications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    sellers: db.users
      .filter((u) => u.role === 'seller')
      .map((u) => ({
        id: u.id,
        username: u.username,
        sellerLabel: u.sellerLabel || u.username,
        status: u.status,
        chipStock: getSellerStock(u),
        avatarUrl: u.avatarUrl,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt,
      })),
    abuseReports: [...db.abuseReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    auditLogs: [...db.adminAuditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 150),
  };
  res.json(overview);
});

app.post('/api/admin/seller-applications/:id/decision', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const appId = String(req.params.id ?? '');
  const decision = String(req.body?.decision ?? '');
  const adminNote = sanitizeChatBody(req.body?.note).slice(0, 300);
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'Geçersiz karar (approve veya reject olmalıdır).' });
    return;
  }
  const admin = req.user!;
  const now = new Date().toISOString();

  const outcome = await withDbWrite((db) => {
    const appRec = db.sellerApplications.find((a) => a.id === appId);
    if (!appRec) return { error: 'Başvuru bulunamadı.' as const, status: 404 };
    if (appRec.status !== 'pending') {
      return { error: 'Bu başvuru daha önce sonuçlandırılmış.' as const, status: 409 };
    }
    const targetUser = db.users.find((u) => u.id === appRec.userId);
    if (!targetUser) return { error: 'Başvuru sahibi kullanıcı bulunamadı.' as const, status: 404 };
    if (targetUser.role === 'admin') {
      return { error: 'Yönetici hesabının rolü değiştirilemez.' as const, status: 400 };
    }

    appRec.status = decision === 'approve' ? 'approved' : 'rejected';
    appRec.adminNote = adminNote || null;
    appRec.reviewedBy = admin.username;
    appRec.reviewedAt = now;

    if (decision === 'approve') {
      targetUser.role = 'seller';
      targetUser.status = 'active';
      targetUser.sellerLabel = appRec.displayName;
      if (typeof targetUser.chipStock !== 'number') {
        targetUser.chipStock = Math.max(0, Math.round(targetUser.chips));
      }
    }

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: admin.id,
      adminName: admin.username,
      action: decision === 'approve' ? 'seller_app_approve' : 'seller_app_reject',
      targetId: targetUser.id,
      targetName: targetUser.username,
      note: adminNote || (decision === 'approve' ? `${appRec.displayName} onaylandı` : 'Reddedildi'),
      createdAt: now,
    };
    db.adminAuditLogs.push(log);

    return { application: appRec, user: targetUser, log };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncSellerApplicationToPostgres(outcome.application);
    await syncUserToPostgres(outcome.user);
    await syncAuditLogToPostgres(outcome.log);
  }
  res.json({ application: outcome.application, user: toPublicUser(outcome.user) });
});

app.patch('/api/admin/sellers/:sellerId/status', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const sellerId = String(req.params.sellerId ?? '');
  const nextStatus = String(req.body?.status ?? '');
  const note = sanitizeChatBody(req.body?.note).slice(0, 300);
  if (nextStatus !== 'active' && nextStatus !== 'suspended') {
    res.status(400).json({ error: 'Durum active veya suspended olmalıdır.' });
    return;
  }
  const admin = req.user!;
  const now = new Date().toISOString();

  const outcome = await withDbWrite((db) => {
    const seller = db.users.find((u) => u.id === sellerId);
    if (!seller || seller.role !== 'seller') {
      return { error: 'Çip satıcısı bulunamadı.' as const, status: 404 };
    }
    seller.status = nextStatus;
    seller.restrictionReason = nextStatus === 'suspended' ? note || 'Satıcı hesabı yönetici tarafından askıya alındı.' : null;
    seller.lastActiveAt = now;

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: admin.id,
      adminName: admin.username,
      action: nextStatus === 'suspended' ? 'seller_suspend' : 'seller_reactivate',
      targetId: seller.id,
      targetName: seller.username,
      note: note || null,
      createdAt: now,
    };
    db.adminAuditLogs.push(log);
    return { seller, log };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncUserToPostgres(outcome.seller);
    await syncAuditLogToPostgres(outcome.log);
  }
  res.json({ seller: toPublicUser(outcome.seller) });
});

app.post('/api/admin/abuse-reports/:id/resolve', requireAdmin, async (req: AuthedRequest, res) => {
  if (!checkPersistentWriteAllowed(res)) return;
  const reportId = String(req.params.id ?? '');
  const action = String(req.body?.status ?? '');
  const note = sanitizeChatBody(req.body?.note).slice(0, 300);
  if (action !== 'resolved' && action !== 'dismissed') {
    res.status(400).json({ error: 'Karar resolved veya dismissed olmalıdır.' });
    return;
  }
  const admin = req.user!;
  const now = new Date().toISOString();

  const outcome = await withDbWrite((db) => {
    const rep = db.abuseReports.find((r) => r.id === reportId);
    if (!rep) return { error: 'Şikâyet kaydı bulunamadı.' as const, status: 404 };
    rep.status = action;
    rep.adminNote = note || null;
    rep.resolvedBy = admin.username;
    rep.resolvedAt = now;

    const log: AdminAuditLog = {
      id: newId('aud'),
      adminId: admin.id,
      adminName: admin.username,
      action: `abuse_report_${action}`,
      targetId: rep.reportedUserId,
      targetName: rep.reportedUsername,
      note: note || rep.reason.slice(0, 120),
      createdAt: now,
    };
    db.adminAuditLogs.push(log);
    return { report: rep, log };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error });
    return;
  }
  if (isPostgresConnected()) {
    await syncAbuseReportToPostgres(outcome.report);
    await syncAuditLogToPostgres(outcome.log);
  }
  res.json({ report: outcome.report });
});

// -------------------- Vite Dev / Production Static Serving --------------------

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const db = loadDb(); // Initialize local store safely (read-only skipped on Vercel)
  const dbStatus = await initPostgres();
  if (dbStatus.connected) {
    const hydrated = await hydrateFromPostgres(db);
    console.log(`[BARONBET PG] Startup hydration ${hydrated ? 'completed' : 'failed'} (users=${db.users.length}, adminClaimed=${Boolean(db.adminCredential)})`);
  }
  const emailStatus = getEmailStatus();
  const envInfo = getPostgresEnvInfo();
  const storageMode = getStorageMode();
  console.log(
    `[BARONBET] STORAGE_MODE=${storageMode} | DB=${dbStatus.mode} (connected=${dbStatus.connected}, source=${envInfo.source ?? 'none'}, host=${envInfo.host ?? 'none'}, code=${dbStatus.errorCode ?? 'none'}, vercel=${Boolean(dbStatus.isVercel)}) | EMAIL=${emailStatus.provider} (configured=${emailStatus.configured}) | SESSION_SECRET_PERSISTENT=${isSessionSecretPersistent()}`
  );
  if (isProductionRuntime() && !dbStatus.connected) {
    console.error(
      '[BARONBET] UYARI: Üretim ortamında Supabase PostgreSQL bağlı değil. Geçici JSON / /tmp depolamasına sessiz geri dönüş ENGELLENDİ.'
    );
  }

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (base === 'index.html' || base === 'sw.js' || base === 'manifest.webmanifest') {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build bulunamadı. Önce npm run build çalıştırın.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BARONBET sunucusu http://localhost:${PORT} adresinde çalışıyor`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
