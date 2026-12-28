import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SLOT_GAMES } from '../src/shared/gamesCatalog.ts';
import { ALL_SPECIAL_GAMES } from '../src/shared/arcadeCatalog.ts';
import type {
  AbuseReport,
  AccountAppeal,
  AccountStatus,
  AdminAuditLog,
  ChatMessage,
  ChickenRoundState,
  ChipTransaction,
  DepositOrder,
  FruitPopTile,
  MemorySymbolId,
  PayoutProfilePublic,
  PublicGameStatus,
  ReferralRewardRecord,
  ReviewStatus,
  RiskLevel,
  RiskSignal,
  SellerApplication,
  SellerTransactionRecord,
  SpinRecord,
  SystemSettings,
  UserPublic,
  UserRole,
  WelcomeBonusGrant,
  WithdrawalRequest,
} from '../src/shared/types.ts';
import type { OkeyRoundInternal } from './okeyEngine.ts';

export interface StoredPayoutProfile {
  fullName: string;
  maskedIban: string;
  updatedAt: string;
}

export interface DepositChallenge {
  id: string;
  userId: string;
  amount: number;
  note: string;
  otpCode: string;
  used: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface IdempotencyRecord {
  actorId: string;
  action: string;
  response: unknown;
  createdAt: string;
}

export interface PhoneOtpChallenge {
  id: string;
  phoneE164: string;
  codeHash: string;
  codeSalt: string;
  attempts: number;
  used: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface EmailOtpChallenge {
  id: string;
  userId?: string | null;
  emailLower: string;
  codeHash: string;
  codeSalt: string;
  purpose: 'register' | 'password_reset';
  attempts: number;
  maxAttempts: number;
  used: boolean;
  ipHash?: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  emailVerified?: boolean;
  phone?: string | null;
  phoneE164?: string | null;
  phoneVerified?: boolean;
  googleId?: string | null;
  authProvider?: 'local' | 'google';
  passwordHash: string;
  passwordSalt: string;
  passwordResetAt?: string | null;
  tempPasswordHash?: string | null;
  tempPasswordSalt?: string | null;
  tempPasswordExpiresAt?: string | null;
  tempPasswordUsed?: boolean;
  mustChangePassword?: boolean;
  failedLoginAttempts?: number;
  lockedUntil?: string | null;
  lastPasswordChangedAt?: string | null;
  avatarUrl: string;
  role: UserRole;
  status: AccountStatus;
  reviewStatus?: ReviewStatus;
  riskScore?: number;
  riskLevel?: RiskLevel;
  riskReasons?: string[];
  restrictionReason?: string | null;
  deviceIdHash?: string | null;
  signupIpHash?: string | null;
  welcomeBonusGranted?: boolean;
  welcomeBonusTxId?: string | null;
  chips: number;
  withdrawableBalance?: number;
  chipStock?: number;
  sellerLabel?: string;
  payoutProfile?: StoredPayoutProfile | null;
  favorites: string[];
  freeSpinsByGame?: Record<string, number>;
  createdAt: string;
  lastActiveAt: string;
  lastDailyBonusAt: string | null;
  totalSpins: number;
  totalWon: number;
  totalWagered: number;
  biggestWin: number;
  referralCode?: string;
  referredByUserId?: string | null;
  referralCount?: number;
  referralEarnedChips?: number;
}

export interface DatabaseSchema {
  users: StoredUser[];
  transactions: ChipTransaction[];
  sellerTransactions: SellerTransactionRecord[];
  withdrawals: WithdrawalRequest[];
  depositOrders: DepositOrder[];
  depositChallenges: Record<string, DepositChallenge>;
  otpChallenges: Record<string, PhoneOtpChallenge>;
  emailCodes: Record<string, EmailOtpChallenge>;
  welcomeBonusGrants: WelcomeBonusGrant[];
  accountAppeals: AccountAppeal[];
  sellerApplications: SellerApplication[];
  chatMessages: ChatMessage[];
  abuseReports: AbuseReport[];
  riskSignals: RiskSignal[];
  adminAuditLogs: AdminAuditLog[];
  revokedSessions: Record<string, number>;
  chickenRounds: Record<string, ChickenRoundState & { userId: string }>;
  rocketRounds: Record<string, { roundId: string; userId: string; bet: number; crashPoint: number; status: 'active' | 'crashed' | 'cashed_out'; payout: number; startedAt: number }>;
  fruitPopRounds: Record<string, { roundId: string; userId: string; bet: number; board: FruitPopTile[]; revealed: Record<number, FruitPopTile>; safeHits: number; status: 'active' | 'busted' | 'cashed_out'; payout: number }>;
  memoryRounds: Record<string, { roundId: string; userId: string; bet: number; board: MemorySymbolId[]; maxMoves: number; status: 'active' | 'completed' | 'failed'; payout: number }>;
  okeyRounds: Record<string, OkeyRoundInternal>;
  referralRewards: ReferralRewardRecord[];
  idempotencyKeys: Record<string, IdempotencyRecord>;
  spins: SpinRecord[];
  gameStatuses: Record<string, PublicGameStatus>;
  settings: SystemSettings;
  adminCredential: {
    hash: string;
    salt: string;
    claimedAt: string;
    claimedByUserId?: string | null;
    claimedByUsername: string;
  } | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = process.env.BARONBET_DB_FILE
  ? path.resolve(process.env.BARONBET_DB_FILE)
  : path.join(DATA_DIR, 'baronbet-db.json');
const DB_BACKUP_FILE = `${DB_FILE}.bak`;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function isSessionSecretPersistent(): boolean {
  return Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16);
}

const DEFAULT_SETTINGS: SystemSettings = {
  siteAnnouncement: 'Hem eğlen hem kazan! Tüm yeni üyelere otomatik 50 TL hoş geldin hediyesi.',
  welcomeChips: 50,
  dailyBonusChips: 50,
  minBet: 1,
  maxBet: 2500,
  maintenanceMode: false,
  entertainmentNotice: 'Hem eğlen hem kazan!',
  supportTelegram: '',
};

function buildInitialGameStatuses(): Record<string, PublicGameStatus> {
  const map: Record<string, PublicGameStatus> = {};
  for (const game of SLOT_GAMES) {
    map[game.id] = { id: game.id, active: true, totalSpins: 0 };
  }
  for (const sp of ALL_SPECIAL_GAMES) {
    map[sp.id] = { id: sp.id, active: true, totalSpins: 0 };
  }
  return map;
}

function createEmptyDb(): DatabaseSchema {
  return {
    users: [],
    transactions: [],
    sellerTransactions: [],
    withdrawals: [],
    depositOrders: [],
    depositChallenges: {},
    otpChallenges: {},
    emailCodes: {},
    welcomeBonusGrants: [],
    accountAppeals: [],
    sellerApplications: [],
    chatMessages: [],
    abuseReports: [],
    riskSignals: [],
    adminAuditLogs: [],
    revokedSessions: {},
    chickenRounds: {},
    rocketRounds: {},
    fruitPopRounds: {},
    memoryRounds: {},
    okeyRounds: {},
    referralRewards: [],
    idempotencyKeys: {},
    spins: [],
    gameStatuses: buildInitialGameStatuses(),
    settings: { ...DEFAULT_SETTINGS },
    adminCredential: null,
  };
}

let dbCache: DatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function parseDbJson(raw: string): DatabaseSchema {
  const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
  const statuses = buildInitialGameStatuses();
  if (parsed.gameStatuses) {
    for (const [key, val] of Object.entries(parsed.gameStatuses)) {
      if (statuses[key] && val && typeof val.active === 'boolean') {
        statuses[key] = {
          id: key,
          active: val.active,
          totalSpins: typeof val.totalSpins === 'number' ? val.totalSpins : 0,
        };
      }
    }
  }
  const mergedSettings: SystemSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };
  if (parsed.settings && parsed.settings.welcomeChips === 10000 && !parsed.sellerTransactions) {
    mergedSettings.welcomeChips = 50;
    mergedSettings.dailyBonusChips = 50;
    mergedSettings.minBet = 1;
    mergedSettings.siteAnnouncement = DEFAULT_SETTINGS.siteAnnouncement;
    mergedSettings.entertainmentNotice = DEFAULT_SETTINGS.entertainmentNotice;
  }

  const users = Array.isArray(parsed.users)
    ? parsed.users.map((u) => {
        const withdrawableBalance =
          typeof u.withdrawableBalance === 'number' && Number.isFinite(u.withdrawableBalance)
            ? Math.max(0, Math.round(u.withdrawableBalance))
            : 0;
        const chipStock =
          u.role === 'seller'
            ? typeof u.chipStock === 'number' && Number.isFinite(u.chipStock)
              ? Math.max(0, Math.round(u.chipStock))
              : Math.max(0, Math.round(u.chips ?? 0))
            : undefined;
        return {
          ...u,
          emailVerified: Boolean(u.emailVerified),
          phone: typeof u.phone === 'string' ? u.phone : u.phone ?? null,
          phoneE164: typeof u.phoneE164 === 'string' ? u.phoneE164 : u.phoneE164 ?? null,
          phoneVerified: Boolean(u.phoneVerified),
          googleId: typeof u.googleId === 'string' ? u.googleId : null,
          authProvider: u.authProvider === 'google' ? ('google' as const) : ('local' as const),
          reviewStatus: u.reviewStatus ?? 'clear',
          riskScore: typeof u.riskScore === 'number' ? u.riskScore : 0,
          riskLevel: u.riskLevel ?? 'low',
          riskReasons: Array.isArray(u.riskReasons) ? u.riskReasons : [],
          restrictionReason: u.restrictionReason ?? null,
          deviceIdHash: u.deviceIdHash ?? null,
          signupIpHash: u.signupIpHash ?? null,
          welcomeBonusGranted: Boolean(u.welcomeBonusGranted),
          welcomeBonusTxId: u.welcomeBonusTxId ?? null,
          passwordResetAt: u.passwordResetAt ?? null,
          tempPasswordHash: typeof u.tempPasswordHash === 'string' ? u.tempPasswordHash : null,
          tempPasswordSalt: typeof u.tempPasswordSalt === 'string' ? u.tempPasswordSalt : null,
          tempPasswordExpiresAt: typeof u.tempPasswordExpiresAt === 'string' ? u.tempPasswordExpiresAt : null,
          tempPasswordUsed: Boolean(u.tempPasswordUsed),
          mustChangePassword: Boolean(u.mustChangePassword),
          failedLoginAttempts: typeof u.failedLoginAttempts === 'number' ? Math.max(0, u.failedLoginAttempts) : 0,
          lockedUntil: typeof u.lockedUntil === 'string' ? u.lockedUntil : null,
          lastPasswordChangedAt: typeof u.lastPasswordChangedAt === 'string' ? u.lastPasswordChangedAt : null,
          withdrawableBalance,
          ...(u.role === 'seller' ? { chipStock, chips: chipStock ?? 0 } : {}),
          payoutProfile: u.payoutProfile ?? null,
          referralCode:
            typeof u.referralCode === 'string' && u.referralCode.trim()
              ? u.referralCode.trim().toUpperCase()
              : `RYL${crypto.createHash('sha256').update(u.id).digest('hex').slice(0, 6).toUpperCase()}`,
          referredByUserId: u.referredByUserId ?? null,
          referralCount: typeof u.referralCount === 'number' ? u.referralCount : 0,
          referralEarnedChips: typeof u.referralEarnedChips === 'number' ? u.referralEarnedChips : 0,
        };
      })
    : [];

  return {
    users,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    sellerTransactions: Array.isArray(parsed.sellerTransactions) ? parsed.sellerTransactions : [],
    withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
    depositOrders: Array.isArray(parsed.depositOrders) ? parsed.depositOrders : [],
    depositChallenges:
      parsed.depositChallenges && typeof parsed.depositChallenges === 'object'
        ? parsed.depositChallenges
        : {},
    otpChallenges:
      parsed.otpChallenges && typeof parsed.otpChallenges === 'object'
        ? parsed.otpChallenges
        : {},
    emailCodes:
      parsed.emailCodes && typeof parsed.emailCodes === 'object'
        ? parsed.emailCodes
        : {},
    welcomeBonusGrants: Array.isArray(parsed.welcomeBonusGrants) ? parsed.welcomeBonusGrants : [],
    accountAppeals: Array.isArray(parsed.accountAppeals) ? parsed.accountAppeals : [],
    sellerApplications: Array.isArray(parsed.sellerApplications) ? parsed.sellerApplications : [],
    chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
    abuseReports: Array.isArray(parsed.abuseReports) ? parsed.abuseReports : [],
    riskSignals: Array.isArray(parsed.riskSignals) ? parsed.riskSignals : [],
    adminAuditLogs: Array.isArray(parsed.adminAuditLogs) ? parsed.adminAuditLogs : [],
    revokedSessions:
      parsed.revokedSessions && typeof parsed.revokedSessions === 'object'
        ? parsed.revokedSessions
        : {},
    chickenRounds:
      parsed.chickenRounds && typeof parsed.chickenRounds === 'object'
        ? parsed.chickenRounds
        : {},
    rocketRounds:
      parsed.rocketRounds && typeof parsed.rocketRounds === 'object'
        ? parsed.rocketRounds
        : {},
    fruitPopRounds:
      parsed.fruitPopRounds && typeof parsed.fruitPopRounds === 'object'
        ? parsed.fruitPopRounds
        : {},
    memoryRounds:
      parsed.memoryRounds && typeof parsed.memoryRounds === 'object'
        ? parsed.memoryRounds
        : {},
    okeyRounds:
      parsed.okeyRounds && typeof parsed.okeyRounds === 'object'
        ? parsed.okeyRounds
        : {},
    referralRewards: Array.isArray(parsed.referralRewards) ? parsed.referralRewards : [],
    idempotencyKeys:
      parsed.idempotencyKeys && typeof parsed.idempotencyKeys === 'object'
        ? parsed.idempotencyKeys
        : {},
    spins: Array.isArray(parsed.spins) ? parsed.spins : [],
    gameStatuses: statuses,
    settings: mergedSettings,
    adminCredential: parsed.adminCredential ?? null,
  };
}

export function loadDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  // On Vercel serverless, never touch the read-only filesystem or /tmp; hydrate from PostgreSQL instead.
  if (isVercelRuntime()) {
    dbCache = createEmptyDb();
    return dbCache;
  }
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    if (fs.existsSync(DB_BACKUP_FILE)) {
      try {
        dbCache = parseDbJson(fs.readFileSync(DB_BACKUP_FILE, 'utf-8'));
        persistDbSync(dbCache);
        return dbCache;
      } catch {
        // fall through to empty DB only if backup is also unreadable
      }
    }
    dbCache = createEmptyDb();
    persistDbSync(dbCache);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    dbCache = parseDbJson(raw);
    return dbCache;
  } catch (err) {
    console.error('[BARONBET DB] Primary database read failed, attempting backup recovery:', err);
    if (fs.existsSync(DB_BACKUP_FILE)) {
      try {
        dbCache = parseDbJson(fs.readFileSync(DB_BACKUP_FILE, 'utf-8'));
        return dbCache;
      } catch (backupErr) {
        console.error('[BARONBET DB] Backup recovery also failed:', backupErr);
      }
    }
    // Never silently overwrite an existing corrupted DB file with an empty DB
    throw new Error('Veritabanı dosyası okunamadı. Mevcut hesaplar korunmak için üzerine yazılmadı.');
  }
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || isVercelRuntime();
}

function persistDbSync(db: DatabaseSchema) {
  // Never silently write to ephemeral local JSON or /tmp in production or Vercel serverless.
  if (isProductionRuntime()) {
    return;
  }
  ensureDir();
  const parentDir = path.dirname(DB_FILE);
  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      fs.copyFileSync(DB_FILE, DB_BACKUP_FILE);
    } catch {
      // ignore backup copy error if disk permissions block it
    }
  }
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempFile, DB_FILE);
}

export async function withDbWrite<T>(fn: (db: DatabaseSchema) => T): Promise<T> {
  const db = loadDb();
  let result!: T;
  const task = writeQueue.then(() => {
    result = fn(db);
    // Bound stored histories so the JSON database stays fast and lean (NEVER trims users!)
    if (db.transactions.length > 5000) {
      db.transactions = db.transactions.slice(-5000);
    }
    if (db.sellerTransactions.length > 3000) {
      db.sellerTransactions = db.sellerTransactions.slice(-3000);
    }
    if (db.withdrawals.length > 2000) {
      db.withdrawals = db.withdrawals.slice(-2000);
    }
    if (db.depositOrders.length > 3000) {
      db.depositOrders = db.depositOrders.slice(-3000);
    }
    const nowMs = Date.now();
    const chEntries = Object.entries(db.depositChallenges);
    if (chEntries.length > 500) {
      const active = chEntries.filter(([, c]) => !c.used && new Date(c.expiresAt).getTime() > nowMs);
      db.depositChallenges = Object.fromEntries(active.slice(-500));
    }
    const otpEntries = Object.entries(db.otpChallenges);
    if (otpEntries.length > 500) {
      const active = otpEntries.filter(([, c]) => !c.used && new Date(c.expiresAt).getTime() > nowMs);
      db.otpChallenges = Object.fromEntries(active.slice(-500));
    }
    const emailEntries = Object.entries(db.emailCodes);
    if (emailEntries.length > 1000) {
      const active = emailEntries.filter(([, c]) => !c.used && new Date(c.expiresAt).getTime() > nowMs);
      db.emailCodes = Object.fromEntries(active.slice(-1000));
    }
    if (db.riskSignals.length > 5000) {
      db.riskSignals = db.riskSignals.slice(-5000);
    }
    if (db.adminAuditLogs.length > 5000) {
      db.adminAuditLogs = db.adminAuditLogs.slice(-5000);
    }
    if (db.sellerApplications.length > 1000) {
      db.sellerApplications = db.sellerApplications.slice(-1000);
    }
    if (db.chatMessages.length > 8000) {
      db.chatMessages = db.chatMessages.slice(-8000);
    }
    if (db.abuseReports.length > 2000) {
      db.abuseReports = db.abuseReports.slice(-2000);
    }
    const revEntries = Object.entries(db.revokedSessions);
    if (revEntries.length > 1000) {
      const active = revEntries.filter(([, exp]) => exp > nowMs);
      db.revokedSessions = Object.fromEntries(active.slice(-1000));
    }
    const crEntries = Object.entries(db.chickenRounds);
    if (crEntries.length > 500) {
      const active = crEntries.filter(([, r]) => r.status === 'active');
      db.chickenRounds = Object.fromEntries(active.slice(-500));
    }
    if (db.spins.length > 5000) {
      db.spins = db.spins.slice(-5000);
    }
    const idempEntries = Object.entries(db.idempotencyKeys);
    if (idempEntries.length > 2000) {
      idempEntries.sort((a, b) => a[1].createdAt.localeCompare(b[1].createdAt));
      db.idempotencyKeys = Object.fromEntries(idempEntries.slice(-2000));
    }
    persistDbSync(db);
  });
  writeQueue = task.catch(() => undefined);
  await task;
  return result;
}

// Password hashing via scrypt
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// Signed stateless session tokens with revocation ID (jti) and 30-day rolling TTL
export interface TokenPayload {
  jti: string;
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function signSessionToken(user: StoredUser): string {
  const payload: TokenPayload = {
    jti: crypto.randomBytes(12).toString('hex'),
    sub: user.id,
    role: user.role,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!constantTimeStringEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    if (payload.jti) {
      const db = loadDb();
      if (db.revokedSessions[payload.jti]) {
        return null;
      }
      const user = db.users.find((u) => u.id === payload.sub);
      if (user?.passwordResetAt) {
        const resetMs = new Date(user.passwordResetAt).getTime();
        if (Number.isFinite(resetMs) && payload.iat < resetMs) {
          return null;
        }
      }
    }
    return payload;
  } catch {
    return null;
  }
}

export function maskIban(raw: string): string {
  const clean = raw.replace(/\s+/g, '').toUpperCase();
  if (clean.length < 10) return 'TR** **** **** **** **** **** **';
  const prefix = clean.slice(0, 4);
  const last4 = clean.slice(-4);
  return `${prefix} **** **** **** **${last4}`;
}

export function getSellerStock(seller: StoredUser): number {
  const val = typeof seller.chipStock === 'number' ? seller.chipStock : seller.chips;
  return Math.max(0, Math.round(val));
}

export function setSellerStock(seller: StoredUser, nextStock: number): void {
  const safe = Math.max(0, Math.round(nextStock));
  seller.chipStock = safe;
  seller.chips = safe;
}

export function toPublicUser(user: StoredUser): UserPublic {
  const withdrawableBalance = Math.max(0, Math.round(user.withdrawableBalance ?? 0));
  const payoutProfile: PayoutProfilePublic | null = user.payoutProfile
    ? {
        fullName: user.payoutProfile.fullName,
        maskedIban: user.payoutProfile.maskedIban,
        updatedAt: user.payoutProfile.updatedAt,
      }
    : null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    phone: user.phone ?? null,
    phoneVerified: Boolean(user.phoneVerified),
    authProvider: user.authProvider === 'google' ? 'google' : 'local',
    avatarUrl: user.avatarUrl,
    role: user.role,
    status: user.status,
    reviewStatus: user.reviewStatus ?? 'clear',
    riskScore: user.riskScore ?? 0,
    riskLevel: user.riskLevel ?? 'low',
    riskReasons: [...(user.riskReasons ?? [])],
    restrictionReason: user.restrictionReason ?? null,
    welcomeBonusGranted: Boolean(user.welcomeBonusGranted),
    welcomeBonusTxId: user.welcomeBonusTxId ?? null,
    chips: user.role === 'seller' ? getSellerStock(user) : user.chips,
    withdrawableBalance,
    ...(user.role === 'seller' ? { chipStock: getSellerStock(user) } : {}),
    sellerLabel: user.sellerLabel,
    payoutProfile,
    favorites: [...user.favorites],
    freeSpinsByGame: { ...(user.freeSpinsByGame ?? {}) },
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
    lastDailyBonusAt: user.lastDailyBonusAt,
    totalSpins: user.totalSpins,
    totalWon: user.totalWon,
    totalWagered: user.totalWagered,
    biggestWin: user.biggestWin,
    referralCode:
      typeof user.referralCode === 'string' && user.referralCode.trim()
        ? user.referralCode.trim().toUpperCase()
        : `RYL${crypto.createHash('sha256').update(user.id).digest('hex').slice(0, 6).toUpperCase()}`,
    referredByUserId: user.referredByUserId ?? null,
    referralCount: typeof user.referralCount === 'number' ? user.referralCount : 0,
    referralEarnedChips: typeof user.referralEarnedChips === 'number' ? user.referralEarnedChips : 0,
    mustChangePassword: Boolean(user.mustChangePassword),
    hasTempPasswordActive: Boolean(
      user.tempPasswordHash &&
        user.tempPasswordSalt &&
        !user.tempPasswordUsed &&
        user.tempPasswordExpiresAt &&
        new Date(user.tempPasswordExpiresAt).getTime() > Date.now()
    ),
    tempPasswordExpiresAt:
      user.tempPasswordHash && !user.tempPasswordUsed ? user.tempPasswordExpiresAt ?? null : null,
    lastPasswordChangedAt: user.lastPasswordChangedAt ?? null,
    lockedUntil:
      user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now() ? user.lockedUntil : null,
  };
}

export function sanitizeAvatar(input: unknown): string {
  if (typeof input !== 'string') return 'preset:crown-gold';
  const trimmed = input.trim();
  if (!trimmed) return 'preset:crown-gold';
  if (/^preset:[a-z0-9-]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // Fallback to safe preset
  }
  return 'preset:crown-gold';
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}
