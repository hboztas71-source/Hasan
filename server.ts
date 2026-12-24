import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { GAME_MAP, SLOT_GAMES } from './src/shared/gamesCatalog.ts';
import crypto from 'node:crypto';
import {
  MIN_MEMBER_CHIP_SELL,
  WITHDRAWAL_LIMITS,
  WITHDRAWABLE_WIN_RATE,
  type AdminOverview,
  type AdminSetupState,
  type ChipTransaction,
  type DepositOrder,
  type PaymentGatewayStatus,
  type PublicSellerDirectoryItem,
  type SellerOverview,
  type SellerTransactionRecord,
  type SpinRecord,
  type WithdrawalRequest,
} from './src/shared/types.ts';
import { runSlotSpin } from './server/slotEngine.ts';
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

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Devam etmek için giriş yapmalısınız.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Oturum süresi doldu. Lütfen tekrar giriş yapın.' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Kullanıcı hesabı bulunamadı.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Hesabınız yönetici tarafından askıya alınmıştır.' });
    return;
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

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/bootstrap', (req, res) => {
  const db = loadDb();
  const token = extractBearer(req);
  let user = null;
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const found = db.users.find((u) => u.id === payload.sub);
      if (found && found.status === 'active') {
        found.lastActiveAt = new Date().toISOString();
        user = toPublicUser(found);
      }
    }
  }
  res.json({
    settings: db.settings,
    gameStatuses: db.gameStatuses,
    adminSetup: getAdminSetupState(),
    user,
  });
});

app.get('/api/games/statuses', (_req, res) => {
  const db = loadDb();
  res.json({ gameStatuses: db.gameStatuses, settings: db.settings });
});

// -------------------- Auth Routes --------------------

app.post('/api/auth/register', rateLimit('register', 20, 15 * 60 * 1000), async (req, res) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const avatarUrl = sanitizeAvatar(req.body?.avatarUrl);

  if (!/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(rawUsername)) {
    res.status(400).json({ error: 'Kullanıcı adı 3-24 karakter olmalı ve yalnızca harf, rakam veya alt çizgi içermelidir.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) || rawEmail.length > 120) {
    res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 100) {
    res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
    return;
  }

  try {
    const result = await withDbWrite((db) => {
      const usernameLower = rawUsername.toLowerCase();
      const emailLower = rawEmail.toLowerCase();
      if (db.users.some((u) => u.usernameLower === usernameLower)) {
        return { error: 'Bu kullanıcı adı zaten kullanılıyor.' as const };
      }
      if (db.users.some((u) => u.emailLower === emailLower)) {
        return { error: 'Bu e-posta adresi zaten kayıtlı.' as const };
      }

      const now = new Date().toISOString();
      const { hash, salt } = hashPassword(rawPassword);
      const welcomeAmount = Math.max(0, Math.round(db.settings.welcomeChips));
      const user: StoredUser = {
        id: newId('usr'),
        username: rawUsername,
        usernameLower,
        email: rawEmail,
        emailLower,
        passwordHash: hash,
        passwordSalt: salt,
        avatarUrl,
        role: 'user',
        status: 'active',
        chips: welcomeAmount,
        withdrawableBalance: 0,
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
      db.users.push(user);

      const tx: ChipTransaction = {
        id: newId('tx'),
        userId: user.id,
        type: 'welcome',
        amount: welcomeAmount,
        balanceAfter: user.chips,
        description: `Yeni üye hoş geldin bakiyesi (+${welcomeAmount.toLocaleString('tr-TR')} TL)`,
        createdAt: now,
      };
      db.transactions.push(tx);

      return { user, token: signSessionToken(user) };
    });

    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }

    res.status(201).json({
      token: result.token,
      user: toPublicUser(result.user),
    });
  } catch {
    res.status(500).json({ error: 'Kayıt işlemi sırasında bir hata oluştu.' });
  }
});

app.post('/api/auth/login', rateLimit('login', 30, 15 * 60 * 1000), async (req, res) => {
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!identifier || !password) {
    res.status(400).json({ error: 'Kullanıcı adı/e-posta ve şifre gereklidir.' });
    return;
  }

  const db = loadDb();
  const user = db.users.find((u) => u.emailLower === identifier || u.usernameLower === identifier);
  if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'Kullanıcı bilgileri veya şifre hatalı.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Hesabınız yönetici tarafından askıya alınmıştır.' });
    return;
  }

  await withDbWrite((d) => {
    const found = d.users.find((u) => u.id === user.id);
    if (found) found.lastActiveAt = new Date().toISOString();
  });

  res.json({
    token: signSessionToken(user),
    user: toPublicUser(user),
  });
});

// -------------------- Authenticated User Routes (Strict Isolation) --------------------

app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toPublicUser(req.user!) });
});

app.patch('/api/me/profile', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const rawAvatar = req.body?.avatarUrl;
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;

  if (rawUsername !== undefined && !/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(rawUsername)) {
    res.status(400).json({ error: 'Kullanıcı adı 3-24 karakter olmalı ve özel karakter içermemelidir.' });
    return;
  }

  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { error: 'Kullanıcı bulunamadı.' as const };

    if (rawUsername && rawUsername.toLowerCase() !== user.usernameLower) {
      if (db.users.some((u) => u.usernameLower === rawUsername.toLowerCase() && u.id !== userId)) {
        return { error: 'Bu kullanıcı adı başka bir üyede kayıtlı.' as const };
      }
      user.username = rawUsername;
      user.usernameLower = rawUsername.toLowerCase();
    }
    if (rawAvatar !== undefined) {
      user.avatarUrl = sanitizeAvatar(rawAvatar);
    }
    user.lastActiveAt = new Date().toISOString();
    return { user };
  });

  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ user: toPublicUser(result.user) });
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
      description: 'Günlük ücretsiz sanal TL bonusu',
      createdAt: nowIso,
    };
    db.transactions.push(tx);

    return { user: toPublicUser(user), bonus, transaction: tx };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error, remainingMs: result.remainingMs });
    return;
  }
  res.json(result);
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

    if (!useFreeSpin && user.chips < rawBet) {
      return {
        error: 'Yetersiz bakiye! Bahsi düşürün veya günlük bonusunuzu alın.' as const,
        status: 400,
        code: 'INSUFFICIENT_CHIPS' as const,
      };
    }

    const now = new Date().toISOString();

    if (!user.freeSpinsByGame) user.freeSpinsByGame = {};

    if (useFreeSpin) {
      user.freeSpinsByGame[gameId] = Math.max(0, currentFree - 1);
    } else {
      // Deduct bet atomically
      user.chips -= rawBet;
      db.transactions.push({
        id: newId('tx'),
        userId: user.id,
        type: 'spin_bet',
        amount: -rawBet,
        balanceAfter: user.chips,
        description: `${game.name} bahis`,
        gameId: game.id,
        createdAt: now,
      });
    }

    // Execute independent cryptographically random spin tailored to this game's mechanic
    const evaluated = runSlotSpin(game, rawBet);

    if (evaluated.freeSpinsAwarded > 0) {
      user.freeSpinsByGame[gameId] = (user.freeSpinsByGame[gameId] ?? 0) + evaluated.freeSpinsAwarded;
    }

    // Credit win atomically + add 20% to withdrawableBalance (withdrawable-only TL wallet)
    let withdrawableAdded = 0;
    if (evaluated.totalWin > 0) {
      user.chips += evaluated.totalWin;
      db.transactions.push({
        id: newId('tx'),
        userId: user.id,
        type: 'spin_win',
        amount: evaluated.totalWin,
        balanceAfter: user.chips,
        description: evaluated.bonusLabel ? `${game.name} — ${evaluated.bonusLabel}` : `${game.name} kazanç`,
        gameId: game.id,
        createdAt: now,
      });

      withdrawableAdded = Math.max(0, Math.round(evaluated.totalWin * WITHDRAWABLE_WIN_RATE));
      if (withdrawableAdded > 0 && user.role === 'user') {
        user.withdrawableBalance = Math.max(0, Math.round(user.withdrawableBalance ?? 0)) + withdrawableAdded;
        db.transactions.push({
          id: newId('tx'),
          userId: user.id,
          type: 'withdrawable_bonus',
          amount: withdrawableAdded,
          balanceAfter: user.withdrawableBalance,
          description: `${game.name} kazancının %20'si çekilebilir TL olarak eklendi`,
          gameId: game.id,
          createdAt: now,
        });
      } else {
        withdrawableAdded = 0;
      }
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
    };
  });

  if ('error' in outcome) {
    res.status(outcome.status ?? 400).json({ error: outcome.error, code: outcome.code });
    return;
  }

  res.json(outcome);
});

// -------------------- Secure Admin Routes --------------------

app.get('/api/admin/status', (_req, res) => {
  res.json(getAdminSetupState());
});

// First-run one-time admin claim / bootstrap ONLY when ADMIN_PASSCODE env is unset and not yet claimed
app.post('/api/admin/bootstrap', rateLimit('admin-boot', 10, 15 * 60 * 1000), async (req, res) => {
  if (getEnvAdminPasscode().length > 0) {
    res.status(403).json({ error: 'Yönetici şifresi sunucu ortam değişkeni ile yapılandırılmış.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const existingToken = extractBearer(req);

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

    if (adminUser) {
      adminUser.role = 'admin';
      adminUser.lastActiveAt = now;
    } else {
      if (!/^[a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{3,24}$/.test(username)) {
        return { error: 'Geçerli bir yönetici kullanıcı adı girin (3-24 karakter).' as const, status: 400 };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { error: 'Geçerli bir yönetici e-posta adresi girin.' as const, status: 400 };
      }
      const userPass = hashPassword(passcode);
      adminUser = {
        id: newId('adm'),
        username,
        usernameLower: username.toLowerCase(),
        email,
        emailLower: email.toLowerCase(),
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
      if (db.users.some((u) => u.emailLower === adminUser!.emailLower || u.usernameLower === adminUser!.usernameLower)) {
        return { error: 'Bu kullanıcı adı veya e-posta zaten kayıtlı. Önce giriş yapıp yönetici kurulumunu tamamlayın.' as const, status: 409 };
      }
      db.users.push(adminUser);
      db.transactions.push({
        id: newId('tx'),
        userId: adminUser.id,
        type: 'welcome',
        amount: adminUser.chips,
        balanceAfter: adminUser.chips,
        description: 'Yönetici hesabı başlangıç bakiyesi',
        createdAt: now,
      });
    }

    db.adminCredential = {
      hash,
      salt,
      claimedAt: now,
      claimedByUsername: adminUser.username,
    };

    return { user: adminUser, token: signSessionToken(adminUser) };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }

  res.status(201).json({
    token: result.token,
    user: toPublicUser(result.user),
    adminSetup: getAdminSetupState(),
  });
});

// Admin elevation / login using env ADMIN_PASSCODE (if configured) or claimed scrypt hash
app.post('/api/admin/unlock', rateLimit('admin-unlock', 15, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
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
    found.lastActiveAt = new Date().toISOString();
    return found;
  });

  if (!updated) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }

  res.json({
    token: signSessionToken(updated),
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
    settings: db.settings,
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
    return payload;
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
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
  const rawName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const rawIban = typeof req.body?.iban === 'string' ? req.body.iban.replace(/\s+/g, '').toUpperCase() : '';

  if (rawName.length < 4 || rawName.length > 80 || !/^[a-zA-ZğüşöçıİĞÜŞÖÇ\s.-]+$/.test(rawName)) {
    res.status(400).json({ error: 'Geçerli bir ad soyad girin (4-80 karakter).' });
    return;
  }
  if (!/^TR\d{24}$/.test(rawIban)) {
    res.status(400).json({ error: 'Geçerli bir demo IBAN formatı girin (TR ile başlayan 26 karakter).' });
    return;
  }

  const userId = req.user!.id;
  const result = await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const now = new Date().toISOString();
    // Store ONLY masked IBAN — never keep full raw IBAN plaintext
    user.payoutProfile = {
      fullName: rawName,
      maskedIban: maskIban(rawIban),
      updatedAt: now,
    };
    user.lastActiveAt = now;
    return toPublicUser(user);
  });

  if (!result) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  res.json({ user: result });
});

// Legacy self-approving 3D Demo OTP routes are permanently disabled (never credit without verified payment)
app.post('/api/wallet/deposit/init', (_req, res) => {
  res.status(410).json({
    error: 'Otomatik demo 3D bakiye ekleme kapatıldı. Ödeme onaylanmadan TL eklenmez. Lütfen yeni 3D ödeme siparişi oluşturun.',
  });
});

app.post('/api/wallet/deposit/confirm', (_req, res) => {
  res.status(410).json({
    error: 'Manuel kodla bakiye ekleme kapatıldı. TL yalnızca doğrulanmış ödeme bildirimi veya onay sonrası eklenir.',
  });
});

// Step 1: Create a strict pending_payment card deposit order (adds 0 TL until payment is confirmed!)
app.post('/api/wallet/deposit/orders', rateLimit('deposit-order', 25, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  const checked = validateDepositAmount(req.body?.amount);
  if (!checked.ok) {
    res.status(400).json({ error: checked.error });
    return;
  }
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçerli işlem doğrulama anahtarı gereklidir.' });
    return;
  }
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : '3D Secure Kart ile TL Yükleme Talebi';

  const gateway = getPaymentGatewayStatus();
  const checkoutBase = (process.env.PAYMENT_GATEWAY_CHECKOUT_URL ?? '').trim();
  const userId = req.user!.id;

  const result = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);

    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === userId && existing.action === 'create_deposit_order') {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const user = db.users.find((u) => u.id === userId);
    if (!user || user.status !== 'active') {
      return { error: 'Aktif hesap bulunamadı.' as const, status: 403 };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const id = newId('dep');
    const orderCode = generateOrderCode();
    const checkoutUrl = validateHostedCheckoutUrl(checkoutBase, {
      id,
      orderCode,
      amount: checked.amount,
      currency: 'TRY',
    });

    const order: DepositOrder = {
      id,
      orderCode,
      idempotencyKey,
      userId: user.id,
      username: user.username,
      amount: checked.amount,
      currency: 'TRY',
      note,
      status: 'pending_payment',
      gatewayProvider: gateway.provider,
      checkoutUrl,
      credited: false,
      expiresAt: new Date(nowMs + DEPOSIT_ORDER_TTL_MS).toISOString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.depositOrders.push(order);

    const message = checkoutUrl
      ? '3D Secure ödeme siparişi oluşturuldu. Ödeme sağlayıcı ekranında ödemeyi tamamlayın; ödeme onaylanmadan hesabınıza TL eklenmez.'
      : 'Ödeme talebi "Ödeme Bekleniyor" olarak kaydedildi. Gerçek ödeme onayı gelmediği sürece hesabınıza TL eklenmez.';

    const payload = { order, paymentGateway: gateway, message };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: userId,
      action: 'create_deposit_order',
      response: payload,
      createdAt: nowIso,
    };
    return payload;
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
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
app.post('/api/webhooks/payment', rateLimit('payment-webhook', 120, 15 * 60 * 1000), async (req: RawBodyRequest, res) => {
  const secret = (process.env.PAYMENT_WEBHOOK_SECRET ?? '').trim();
  const timestampHeader = typeof req.headers['x-payment-timestamp'] === 'string'
    ? req.headers['x-payment-timestamp']
    : undefined;
  const signatureHeader = typeof req.headers['x-payment-signature'] === 'string'
    ? req.headers['x-payment-signature']
    : undefined;
  const rawBody = req.rawBody ?? '';

  const sigCheck = verifyPaymentWebhookSignature({
    secret,
    timestampHeader,
    signatureHeader,
    rawBody,
  });
  if (!sigCheck.ok) {
    res.status(secret.length < 16 ? 503 : 401).json({ error: sigCheck.error });
    return;
  }

  const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
  const statusRaw = req.body?.status;
  const gatewayRef = typeof req.body?.gatewayRef === 'string' ? req.body.gatewayRef.trim() : undefined;
  const failureReason = typeof req.body?.failureReason === 'string' ? req.body.failureReason.trim() : undefined;
  const amount = req.body?.amount !== undefined ? Number(req.body.amount) : undefined;
  const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().toUpperCase() : undefined;

  if (!orderId || !['paid', 'failed', 'cancelled', 'expired'].includes(statusRaw)) {
    res.status(400).json({ error: 'Geçersiz webhook ödeme bildirimi.' });
    return;
  }

  const result = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);
    const order = db.depositOrders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!order) return { error: 'Ödeme siparişi bulunamadı.' as const, status: 404 };

    const transition = evaluateOrderTransition(order, {
      status: statusRaw,
      amount,
      currency,
      gatewayRef,
      failureReason,
      verifiedBy: 'webhook',
    });
    if (!transition.ok) return { error: transition.error, status: transition.statusCode };

    if (transition.duplicate) {
      return { ok: true, duplicate: true, order };
    }

    const now = new Date().toISOString();
    order.status = transition.nextStatus;
    order.updatedAt = now;
    if (transition.gatewayRef) order.gatewayRef = transition.gatewayRef;
    if (transition.failureReason) order.failureReason = transition.failureReason;
    order.verifiedBy = 'webhook';

    if (transition.shouldCredit && !order.credited) {
      const user = db.users.find((u) => u.id === order.userId);
      if (!user) return { error: 'Siparişe ait kullanıcı bulunamadı.' as const, status: 404 };
      user.chips += transition.creditAmount;
      user.lastActiveAt = now;
      order.credited = true;
      order.paidAt = now;
      db.transactions.push({
        id: newId('tx'),
        userId: user.id,
        type: 'deposit_card_verified',
        amount: transition.creditAmount,
        balanceAfter: user.chips,
        description: `3D Kart Ödeme Onaylandı (${order.orderCode} · Ref: ${transition.gatewayRef})`,
        createdAt: now,
      });
    }

    return { ok: true, duplicate: false, order };
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
});

// Admin manual payment verification (for external POS / bank receipt confirmation)
// Strictly requires external paymentRef when marking paid, and NEVER credits on mark_failed.
app.post('/api/admin/deposits/:orderId/decision', requireAdmin, async (req: AuthedRequest, res) => {
  const orderId = req.params.orderId;
  const decision = req.body?.decision;
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const gatewayRef = typeof req.body?.gatewayRef === 'string' ? req.body.gatewayRef.trim() : '';
  const failureReason = typeof req.body?.failureReason === 'string' && req.body.failureReason.trim()
    ? req.body.failureReason.trim().slice(0, 180)
    : 'Ödeme teyit edilemedi / gelmedi';

  if (decision !== 'mark_paid' && decision !== 'mark_failed') {
    res.status(400).json({ error: 'Geçersiz ödeme doğrulama kararı.' });
    return;
  }
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçerli işlem doğrulama anahtarı gereklidir.' });
    return;
  }

  const adminId = req.user!.id;
  const adminUsername = req.user!.username;

  const result = await withDbWrite((db) => {
    expireStaleDepositOrders(db.depositOrders);

    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === adminId && existing.action === `admin_deposit:${orderId}`) {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const order = db.depositOrders.find((o) => o.id === orderId);
    if (!order) return { error: 'Ödeme siparişi bulunamadı.' as const, status: 404 };

    const transition = evaluateOrderTransition(order, {
      status: decision === 'mark_paid' ? 'paid' : 'failed',
      amount: order.amount,
      currency: order.currency,
      gatewayRef: decision === 'mark_paid' ? gatewayRef : undefined,
      failureReason: decision === 'mark_failed' ? failureReason : undefined,
      verifiedBy: 'admin',
    });
    if (!transition.ok) return { error: transition.error, status: transition.statusCode };

    let updatedUser: ReturnType<typeof toPublicUser> | undefined;
    if (!transition.duplicate) {
      const now = new Date().toISOString();
      order.status = transition.nextStatus;
      order.updatedAt = now;
      order.verifiedBy = 'admin';
      order.verifiedByUsername = adminUsername;
      if (transition.gatewayRef) order.gatewayRef = transition.gatewayRef;
      if (transition.failureReason) order.failureReason = transition.failureReason;

      if (transition.shouldCredit && !order.credited) {
        const member = db.users.find((u) => u.id === order.userId);
        if (!member) return { error: 'Üye hesabı bulunamadı.' as const, status: 404 };
        member.chips += transition.creditAmount;
        member.lastActiveAt = now;
        order.credited = true;
        order.paidAt = now;
        db.transactions.push({
          id: newId('tx'),
          userId: member.id,
          type: 'deposit_card_verified',
          amount: transition.creditAmount,
          balanceAfter: member.chips,
          description: `3D Kart Ödeme Onayı (${order.orderCode} · Ref: ${transition.gatewayRef} · ${adminUsername})`,
          actorId: adminId,
          createdAt: now,
        });
        updatedUser = toPublicUser(member);
      }
    }

    const payload = { order, user: updatedUser };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: adminId,
      action: `admin_deposit:${orderId}`,
      response: payload,
      createdAt: new Date().toISOString(),
    };
    return payload;
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.json(result);
});

// Member withdrawal request from withdrawableBalance (strictly 200 / 300 / 500 / 1000 TL)
app.post('/api/wallet/withdraw', rateLimit('wallet-withdraw', 25, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  const amount = Number(req.body?.amount);
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : 'Çekilebilir TL çekim talebi';

  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçerli işlem doğrulama anahtarı gereklidir.' });
    return;
  }
  if (!Number.isInteger(amount) || !ALLOWED_WITHDRAWAL_SET.has(amount)) {
    res.status(400).json({ error: 'Çekim tutarı yalnızca 200, 300, 500 veya 1.000 TL olabilir.' });
    return;
  }

  const userId = req.user!.id;
  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === userId && existing.action === 'wallet_withdraw') {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const user = db.users.find((u) => u.id === userId && u.role === 'user');
    if (!user || user.status !== 'active') {
      return { error: 'Çekim talebi yalnızca aktif üye hesapları için oluşturulabilir.' as const, status: 403 };
    }
    if (!user.payoutProfile) {
      return { error: 'Çekim talebi oluşturmadan önce Ad Soyad ve demo IBAN bilginizi kaydedin.' as const, status: 400 };
    }
    const available = Math.max(0, Math.round(user.withdrawableBalance ?? 0));
    if (available < amount) {
      return {
        error: `Yetersiz Çekilebilir TL! Mevcut çekilebilir bakiyeniz: ${available.toLocaleString('tr-TR')} TL.` as const,
        status: 400,
      };
    }

    const now = new Date().toISOString();
    user.withdrawableBalance = available - amount;
    user.lastActiveAt = now;

    const wReq: WithdrawalRequest = {
      id: newId('wdr'),
      idempotencyKey,
      userId: user.id,
      username: user.username,
      amount,
      fullName: user.payoutProfile.fullName,
      maskedIban: user.payoutProfile.maskedIban,
      status: 'pending',
      note,
      createdAt: now,
      updatedAt: now,
    };
    db.withdrawals.push(wReq);

    db.transactions.push({
      id: newId('tx'),
      userId: user.id,
      type: 'withdraw_request',
      amount: -amount,
      balanceAfter: user.withdrawableBalance,
      description: `Çekim talebi (${amount.toLocaleString('tr-TR')} TL · ${user.payoutProfile.maskedIban})`,
      createdAt: now,
    });

    const payload = { user: toPublicUser(user), withdrawal: wReq };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: userId,
      action: 'wallet_withdraw',
      response: payload,
      createdAt: now,
    };
    return payload;
  });

  if ('error' in result) {
    res.status(result.status ?? 400).json({ error: result.error });
    return;
  }
  res.status(201).json(result);
});

// Member sells chips (from withdrawableBalance, min 200 TL) to an authorized active seller
app.post('/api/wallet/sell-to-seller', rateLimit('sell-to-seller', 30, 15 * 60 * 1000), requireAuth, async (req: AuthedRequest, res) => {
  const sellerId = typeof req.body?.sellerId === 'string' ? req.body.sellerId.trim() : '';
  const amount = Number(req.body?.amount);
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : 'Üye satıcıya çekilebilir TL satışı';

  if (!sellerId) {
    res.status(400).json({ error: 'Lütfen bir yetkili satıcı seçin.' });
    return;
  }
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçerli işlem doğrulama anahtarı gereklidir.' });
    return;
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < MIN_MEMBER_CHIP_SELL || amount > MAX_TRANSFER_AMOUNT) {
    res.status(400).json({
      error: `Satıcıya çip satış alt limiti ${MIN_MEMBER_CHIP_SELL} TL’dir. Geçerli bir tam sayı tutar girin.`,
    });
    return;
  }

  const userId = req.user!.id;
  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === userId && existing.action === 'member_sell_to_seller') {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const member = db.users.find((u) => u.id === userId && u.role === 'user');
    if (!member || member.status !== 'active') {
      return { error: 'Bu işlem yalnızca aktif üye hesaplarına açıktır.' as const, status: 403 };
    }
    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller || seller.status !== 'active') {
      return { error: 'Seçilen satıcı hesabı aktif değil veya bulunamadı.' as const, status: 404 };
    }
    const available = Math.max(0, Math.round(member.withdrawableBalance ?? 0));
    if (available < amount) {
      return {
        error: `Yetersiz Çekilebilir TL! Mevcut çekilebilir bakiyeniz: ${available.toLocaleString('tr-TR')} TL.` as const,
        status: 400,
      };
    }

    const now = new Date().toISOString();
    member.withdrawableBalance = available - amount;
    member.lastActiveAt = now;
    setSellerStock(seller, getSellerStock(seller) + amount);
    seller.lastActiveAt = now;

    const stx: SellerTransactionRecord = {
      id: newId('stx'),
      idempotencyKey,
      sellerId: seller.id,
      sellerUsername: seller.username,
      targetUserId: member.id,
      targetUsername: member.username,
      type: 'seller_buy_from_member',
      amount,
      sellerBalanceAfter: getSellerStock(seller),
      targetBalanceAfter: member.chips,
      targetWithdrawableAfter: member.withdrawableBalance,
      note,
      createdAt: now,
    };
    db.sellerTransactions.push(stx);

    db.transactions.push({
      id: newId('tx'),
      userId: member.id,
      type: 'seller_buy_from_member',
      amount: -amount,
      balanceAfter: member.withdrawableBalance,
      description: `${seller.username} satıcısına ${amount.toLocaleString('tr-TR')} TL çekilebilir satış`,
      actorId: member.id,
      createdAt: now,
    });

    const payload = { user: toPublicUser(member), transaction: stx };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: userId,
      action: 'member_sell_to_seller',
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
async function handleSellerSellToMember(req: AuthedRequest, res: Response) {
  const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
  const amount = Number(req.body?.amount);
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : 'Üyeye TL satışı';

  if (!targetUserId) {
    res.status(400).json({ error: 'Lütfen geçerli bir üye seçin.' });
    return;
  }
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Tekrarlı işlem koruması için geçerli işlem anahtarı gereklidir.' });
    return;
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0 || amount > MAX_TRANSFER_AMOUNT) {
    res.status(400).json({
      error: `Satış tutarı 1 ile ${MAX_TRANSFER_AMOUNT.toLocaleString('tr-TR')} TL arasında tam sayı olmalıdır.`,
    });
    return;
  }

  const sellerId = req.user!.id;

  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === sellerId && existing.action === 'seller_sell_to_member') {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller || seller.status !== 'active') {
      return { error: 'Aktif satıcı hesabı bulunamadı.' as const, status: 403 };
    }

    const member = db.users.find((u) => u.id === targetUserId && u.role === 'user');
    if (!member) {
      return { error: 'Hedef üye hesabı bulunamadı.' as const, status: 404 };
    }
    if (member.status !== 'active') {
      return { error: 'Askıya alınmış bir üyeye TL satışı yapılamaz.' as const, status: 400 };
    }

    const currentStock = getSellerStock(seller);
    if (currentStock < amount) {
      return { error: 'Yetersiz satıcı çip stoğu! İşlem reddedildi.' as const, status: 400 };
    }

    const now = new Date().toISOString();
    setSellerStock(seller, currentStock - amount);
    member.chips += amount;
    seller.lastActiveAt = now;

    const stx: SellerTransactionRecord = {
      id: newId('stx'),
      idempotencyKey,
      sellerId: seller.id,
      sellerUsername: seller.username,
      targetUserId: member.id,
      targetUsername: member.username,
      type: 'seller_sell_to_member',
      amount,
      sellerBalanceAfter: getSellerStock(seller),
      targetBalanceAfter: member.chips,
      targetWithdrawableAfter: Math.max(0, Math.round(member.withdrawableBalance ?? 0)),
      note,
      createdAt: now,
    };
    db.sellerTransactions.push(stx);

    db.transactions.push({
      id: newId('tx'),
      userId: member.id,
      type: 'seller_sell_to_member',
      amount,
      balanceAfter: member.chips,
      description: `${seller.username} satıcısından TL alışı — ${note}`,
      actorId: seller.id,
      createdAt: now,
    });

    const payload = {
      seller: toPublicUser(seller),
      member: {
        id: member.id,
        username: member.username,
        chips: member.chips,
        withdrawableBalance: Math.max(0, Math.round(member.withdrawableBalance ?? 0)),
      },
      transaction: stx,
    };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: sellerId,
      action: 'seller_sell_to_member',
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
}

app.post('/api/seller/sell-to-member', rateLimit('seller-sell', 60, 15 * 60 * 1000), requireSeller, handleSellerSellToMember);
app.post('/api/seller/transfer', rateLimit('seller-transfer', 60, 15 * 60 * 1000), requireSeller, handleSellerSellToMember);

// Seller BUYS TL/chips FROM member (Üyeden TL Satın Al / Üye Çip Satışı — Min 200 TL from withdrawableBalance or chips)
// Member balance DECREASES, Seller chipStock INCREASES
app.post('/api/seller/buy-from-member', rateLimit('seller-buy', 60, 15 * 60 * 1000), requireSeller, async (req: AuthedRequest, res) => {
  const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
  const amount = Number(req.body?.amount);
  const source: 'withdrawable' | 'chips' = req.body?.source === 'chips' ? 'chips' : 'withdrawable';
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : source === 'withdrawable'
      ? 'Üyeden çekilebilir TL alımı'
      : 'Üyeden oyun bakiyesi TL alımı';

  if (!targetUserId) {
    res.status(400).json({ error: 'Lütfen geçerli bir üye seçin.' });
    return;
  }
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Tekrarlı işlem koruması için geçerli işlem anahtarı gereklidir.' });
    return;
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < MIN_MEMBER_CHIP_SELL || amount > MAX_TRANSFER_AMOUNT) {
    res.status(400).json({
      error: `Üyeden TL/çip alım alt limiti ${MIN_MEMBER_CHIP_SELL} TL’dir. Geçerli bir tam sayı tutar girin.`,
    });
    return;
  }

  const sellerId = req.user!.id;

  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === sellerId && existing.action === 'seller_buy_from_member') {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller || seller.status !== 'active') {
      return { error: 'Aktif satıcı hesabı bulunamadı.' as const, status: 403 };
    }

    const member = db.users.find((u) => u.id === targetUserId && u.role === 'user');
    if (!member) {
      return { error: 'Hedef üye hesabı bulunamadı.' as const, status: 404 };
    }
    if (member.status !== 'active') {
      return { error: 'Askıya alınmış bir üyeden çip alımı yapılamaz.' as const, status: 400 };
    }

    const memberWithdrawable = Math.max(0, Math.round(member.withdrawableBalance ?? 0));
    if (source === 'withdrawable') {
      if (memberWithdrawable < amount) {
        return {
          error: `Üyenin çekilebilir TL bakiyesi yetersiz! Mevcut: ${memberWithdrawable.toLocaleString('tr-TR')} TL.` as const,
          status: 400,
        };
      }
      member.withdrawableBalance = memberWithdrawable - amount;
    } else {
      if (member.chips < amount) {
        return {
          error: `Üyenin oyun bakiyesi yetersiz! Mevcut: ${member.chips.toLocaleString('tr-TR')} TL.` as const,
          status: 400,
        };
      }
      member.chips -= amount;
    }

    const now = new Date().toISOString();
    setSellerStock(seller, getSellerStock(seller) + amount);
    seller.lastActiveAt = now;

    const stx: SellerTransactionRecord = {
      id: newId('stx'),
      idempotencyKey,
      sellerId: seller.id,
      sellerUsername: seller.username,
      targetUserId: member.id,
      targetUsername: member.username,
      type: 'seller_buy_from_member',
      amount,
      sellerBalanceAfter: getSellerStock(seller),
      targetBalanceAfter: member.chips,
      targetWithdrawableAfter: Math.max(0, Math.round(member.withdrawableBalance ?? 0)),
      note,
      createdAt: now,
    };
    db.sellerTransactions.push(stx);

    db.transactions.push({
      id: newId('tx'),
      userId: member.id,
      type: 'seller_buy_from_member',
      amount: -amount,
      balanceAfter: source === 'withdrawable' ? (member.withdrawableBalance ?? 0) : member.chips,
      description: `${seller.username} satıcısına TL satışı (${source === 'withdrawable' ? 'Çekilebilir TL' : 'Oyun Bakiyesi'}) — ${note}`,
      actorId: seller.id,
      createdAt: now,
    });

    const payload = {
      seller: toPublicUser(seller),
      member: {
        id: member.id,
        username: member.username,
        chips: member.chips,
        withdrawableBalance: Math.max(0, Math.round(member.withdrawableBalance ?? 0)),
      },
      transaction: stx,
    };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: sellerId,
      action: 'seller_buy_from_member',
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

// Seller approves or rejects a pending member withdrawal request
app.post('/api/seller/withdrawals/:withdrawalId/decision', rateLimit('seller-wdr', 40, 15 * 60 * 1000), requireSeller, async (req: AuthedRequest, res) => {
  const withdrawalId = req.params.withdrawalId;
  const decision = req.body?.decision;
  const idempotencyKey = parseIdempotencyKey(req.body?.idempotencyKey);
  const note = typeof req.body?.note === 'string' && req.body.note.trim()
    ? req.body.note.trim().slice(0, 120)
    : undefined;

  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'Geçersiz işlem kararı.' });
    return;
  }
  if (!idempotencyKey) {
    res.status(400).json({ error: 'Geçerli işlem doğrulama anahtarı gereklidir.' });
    return;
  }

  const sellerId = req.user!.id;
  const result = await withDbWrite((db) => {
    const existing = db.idempotencyKeys[idempotencyKey];
    if (existing) {
      if (existing.actorId === sellerId && existing.action === `withdraw_decision:${withdrawalId}`) {
        return { ...(existing.response as Record<string, unknown>), duplicate: true };
      }
      return { error: 'Bu işlem anahtarı daha önce kullanılmış.' as const, status: 409 };
    }

    const seller = db.users.find((u) => u.id === sellerId && u.role === 'seller');
    if (!seller || seller.status !== 'active') {
      return { error: 'Aktif satıcı hesabı bulunamadı.' as const, status: 403 };
    }

    const wReq = db.withdrawals.find((w) => w.id === withdrawalId);
    if (!wReq) {
      return { error: 'Çekim talebi bulunamadı.' as const, status: 404 };
    }
    if (wReq.status !== 'pending') {
      return { error: 'Bu çekim talebi daha önce sonuçlandırılmış.' as const, status: 409 };
    }

    const member = db.users.find((u) => u.id === wReq.userId);
    const now = new Date().toISOString();
    wReq.handledBySellerId = seller.id;
    wReq.handledByUsername = seller.username;
    wReq.updatedAt = now;
    if (note) wReq.note = note;

    if (decision === 'approve') {
      wReq.status = 'approved';
      setSellerStock(seller, getSellerStock(seller) + wReq.amount);
      seller.lastActiveAt = now;
      db.sellerTransactions.push({
        id: newId('stx'),
        idempotencyKey,
        sellerId: seller.id,
        sellerUsername: seller.username,
        targetUserId: wReq.userId,
        targetUsername: wReq.username,
        type: 'withdraw_approved',
        amount: wReq.amount,
        sellerBalanceAfter: getSellerStock(seller),
        note: note || `Çekim talebi onaylandı (${wReq.maskedIban})`,
        createdAt: now,
      });
    } else {
      wReq.status = 'rejected';
      if (member) {
        member.withdrawableBalance = Math.max(0, Math.round(member.withdrawableBalance ?? 0)) + wReq.amount;
        db.transactions.push({
          id: newId('tx'),
          userId: member.id,
          type: 'withdraw_refund',
          amount: wReq.amount,
          balanceAfter: member.withdrawableBalance,
          description: `Çekim talebi reddedildi, iade edildi (${seller.username})`,
          actorId: seller.id,
          createdAt: now,
        });
      }
    }

    const payload = { seller: toPublicUser(seller), withdrawal: wReq };
    db.idempotencyKeys[idempotencyKey] = {
      actorId: sellerId,
      action: `withdraw_decision:${withdrawalId}`,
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

app.patch('/api/admin/users/:userId/status', requireAdmin, async (req: AuthedRequest, res) => {
  const targetId = req.params.userId;
  const status = req.body?.status;
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Geçersiz hesap durumu.' });
    return;
  }
  if (targetId === req.user!.id && status === 'suspended') {
    res.status(400).json({ error: 'Kendi yönetici hesabınızı askıya alamazsınız.' });
    return;
  }

  const result = await withDbWrite((db) => {
    const target = db.users.find((u) => u.id === targetId);
    if (!target) return null;
    target.status = status;
    return toPublicUser(target);
  });

  if (!result) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }
  res.json({ user: result });
});

app.patch('/api/admin/games/:gameId', requireAdmin, async (req, res) => {
  const gameId = req.params.gameId;
  const active = req.body?.active;
  if (!GAME_MAP[gameId]) {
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

  res.json({ gameStatus });
});

app.patch('/api/admin/settings', requireAdmin, async (req, res) => {
  const body = req.body ?? {};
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

  res.json({ settings: result });
});

// -------------------- Vite Dev / Production Static Serving --------------------

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  loadDb(); // Initialize persistent store

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build bulunamadı. Önce npm run build çalıştırın.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BARONBET sunucusu http://localhost:${PORT} adresinde çalışıyor`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
