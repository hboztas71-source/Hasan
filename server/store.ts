import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SLOT_GAMES } from '../src/shared/gamesCatalog.ts';
import type {
  ChipTransaction,
  DepositOrder,
  PayoutProfilePublic,
  PublicGameStatus,
  SellerTransactionRecord,
  SpinRecord,
  SystemSettings,
  UserPublic,
  UserRole,
  WithdrawalRequest,
} from '../src/shared/types.ts';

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

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string;
  passwordSalt: string;
  avatarUrl: string;
  role: UserRole;
  status: 'active' | 'suspended';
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
}

export interface DatabaseSchema {
  users: StoredUser[];
  transactions: ChipTransaction[];
  sellerTransactions: SellerTransactionRecord[];
  withdrawals: WithdrawalRequest[];
  depositOrders: DepositOrder[];
  depositChallenges: Record<string, DepositChallenge>;
  idempotencyKeys: Record<string, IdempotencyRecord>;
  spins: SpinRecord[];
  gameStatuses: Record<string, PublicGameStatus>;
  settings: SystemSettings;
  adminCredential: {
    hash: string;
    salt: string;
    claimedAt: string;
    claimedByUsername: string;
  } | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'baronbet-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_SETTINGS: SystemSettings = {
  siteAnnouncement: 'Hoş geldin! Tüm yeni üyelere otomatik 50 TL sanal oyun bakiyesi hediye.',
  welcomeChips: 50,
  dailyBonusChips: 50,
  minBet: 1,
  maxBet: 2500,
  maintenanceMode: false,
  entertainmentNotice:
    'BARONBET yalnızca eğlence amaçlıdır. Gerçek para, para yatırma, para çekme veya gerçek parasal ödül sistemi bulunmamaktadır. Tüm TL bakiyeleri sanal oyun bakiyesidir.',
};

function buildInitialGameStatuses(): Record<string, PublicGameStatus> {
  const map: Record<string, PublicGameStatus> = {};
  for (const game of SLOT_GAMES) {
    map[game.id] = { id: game.id, active: true, totalSpins: 0 };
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

export function loadDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    dbCache = createEmptyDb();
    persistDbSync(dbCache);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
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
    // Migrate legacy 10000 default welcome balance / 10 minBet to requested 50 TL defaults once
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
            withdrawableBalance,
            ...(u.role === 'seller' ? { chipStock, chips: chipStock ?? 0 } : {}),
            payoutProfile: u.payoutProfile ?? null,
          };
        })
      : [];

    dbCache = {
      users,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      sellerTransactions: Array.isArray(parsed.sellerTransactions) ? parsed.sellerTransactions : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
      depositOrders: Array.isArray(parsed.depositOrders) ? parsed.depositOrders : [],
      depositChallenges:
        parsed.depositChallenges && typeof parsed.depositChallenges === 'object'
          ? parsed.depositChallenges
          : {},
      idempotencyKeys:
        parsed.idempotencyKeys && typeof parsed.idempotencyKeys === 'object'
          ? parsed.idempotencyKeys
          : {},
      spins: Array.isArray(parsed.spins) ? parsed.spins : [],
      gameStatuses: statuses,
      settings: mergedSettings,
      adminCredential: parsed.adminCredential ?? null,
    };
  } catch {
    dbCache = createEmptyDb();
    persistDbSync(dbCache);
  }
  return dbCache;
}

function persistDbSync(db: DatabaseSchema) {
  ensureDir();
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempFile, DB_FILE);
}

export async function withDbWrite<T>(fn: (db: DatabaseSchema) => T): Promise<T> {
  const db = loadDb();
  let result!: T;
  const task = writeQueue.then(() => {
    result = fn(db);
    // Bound stored histories so the JSON database stays fast and lean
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
    const chEntries = Object.entries(db.depositChallenges);
    if (chEntries.length > 500) {
      const nowMs = Date.now();
      const active = chEntries.filter(([, c]) => !c.used && new Date(c.expiresAt).getTime() > nowMs);
      db.depositChallenges = Object.fromEntries(active.slice(-500));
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

// Signed stateless Bearer tokens
interface TokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function signSessionToken(user: StoredUser): string {
  const payload: TokenPayload = {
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
    avatarUrl: user.avatarUrl,
    role: user.role,
    status: user.status,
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
