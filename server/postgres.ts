import pg from 'pg';
import type {
  AbuseReport,
  AccountAppeal,
  AccountStatus,
  AdminAuditLog,
  ChatMessage,
  ChipTransaction,
  DatabaseStatus,
  PublicGameStatus,
  ReviewStatus,
  RiskLevel,
  RiskSignal,
  SellerApplication,
  SpinRecord,
  SystemSettings,
  UserRole,
  WelcomeBonusGrant,
} from '../src/shared/types.ts';
import type { DatabaseSchema, EmailOtpChallenge, StoredUser } from './store.ts';
import { maskPhoneE164 } from './authUtils.ts';

const { Pool } = pg;

let pool: pg.Pool | null = null;
let poolUrl: string | null = null;
let lastConnected = false;
let lastError: string | undefined;
let lastErrorCode: string | undefined;
let lastEnvSource: string | null = null;
let hydratedOnce = false;
let hydratePromise: Promise<boolean> | null = null;

const POSTGRES_URL_ENV_KEYS = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'POSTGRES_URL_NON_POOLING',
  'SUPABASE_DB_URL',
] as const;

export function stripSurroundingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function resolvePostgresUrl(env: NodeJS.ProcessEnv = process.env): {
  url: string;
  source: string | null;
} {
  for (const key of POSTGRES_URL_ENV_KEYS) {
    const raw = env[key];
    if (typeof raw !== 'string') continue;
    const cleaned = stripSurroundingQuotes(raw);
    if (cleaned.length > 0) {
      return { url: cleaned, source: key };
    }
  }
  return { url: '', source: null };
}

export function sanitizeDbError(raw: unknown): string {
  const message = raw instanceof Error ? raw.message : String(raw ?? 'Bilinmeyen veritabanı hatası');
  return message
    .replace(/(postgres(?:ql)?:\/\/)[^@\s/]+@/gi, '$1***:***@')
    .replace(/password\s*=\s*[^\s&;]+/gi, 'password=***')
    .slice(0, 400);
}

export function getPostgresUrl(): string {
  return resolvePostgresUrl().url;
}

export function getPostgresEnvInfo(env: NodeJS.ProcessEnv = process.env): {
  configured: boolean;
  source: string | null;
  schemeValid: boolean;
  sslEnabled: boolean;
  host: string | null;
  port: string | null;
  parseError?: string;
} {
  const { url, source } = resolvePostgresUrl(env);
  if (!url) {
    return {
      configured: false,
      source: null,
      schemeValid: false,
      sslEnabled: false,
      host: null,
      port: null,
    };
  }
  if (!/^postgres(?:ql)?:\/\//i.test(url)) {
    return {
      configured: true,
      source,
      schemeValid: false,
      sslEnabled: false,
      host: null,
      port: null,
      parseError: 'Bağlantı adresi postgres:// veya postgresql:// ile başlamalıdır.',
    };
  }
  try {
    const parsed = new URL(url);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    return {
      configured: true,
      source,
      schemeValid: true,
      sslEnabled: !isLocal,
      host: parsed.hostname || null,
      port: parsed.port || '5432',
    };
  } catch {
    return {
      configured: true,
      source,
      schemeValid: false,
      sslEnabled: false,
      host: null,
      port: null,
      parseError: 'Bağlantı adresi URL formatında ayrıştırılamadı (özel karakterler varsa URL-encode edilmelidir).',
    };
  }
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
}

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || isVercelRuntime();
}

export function isPostgresConnected(): boolean {
  return Boolean(pool && lastConnected);
}

export function isPostgresHydrated(): boolean {
  return hydratedOnce;
}

export type StorageMode = 'postgres' | 'postgres_error' | 'blocked_production' | 'local_file';

export function getStorageMode(): StorageMode {
  const { url } = resolvePostgresUrl();
  if (url) {
    return lastConnected ? 'postgres' : 'postgres_error';
  }
  return isProductionRuntime() ? 'blocked_production' : 'local_file';
}

export function getMissingPersistentEnvVars(): string[] {
  const missing: string[] = [];
  if (!getPostgresUrl()) missing.push('DATABASE_URL');
  const secret = (process.env.SESSION_SECRET ?? '').trim();
  if (secret.length < 16) missing.push('SESSION_SECRET');
  return missing;
}

export function getDatabaseStatus(): DatabaseStatus {
  const { url, source } = resolvePostgresUrl();
  const isVercel = isVercelRuntime();
  const isProd = isProductionRuntime();
  const missingEnvVars = getMissingPersistentEnvVars();

  if (!url) {
    return {
      mode: 'local_file',
      configured: false,
      connected: false,
      isVercel,
      envSource: null,
      missingEnvVars,
      persistentWarning: isVercel
        ? 'Vercel sunucusuz ortamda DATABASE_URL tanımlı değil! Geçici JSON dosyasına sessiz geri dönüş engellendi; Supabase PostgreSQL bağlantısı zorunludur.'
        : isProd
          ? 'Üretim ortamında DATABASE_URL tanımlı değil! Geçici dosyaya sessiz geri dönüş engellendi; Supabase PostgreSQL bağlantısı zorunludur.'
          : 'Yerel geliştirme modu (data/baronbet-db.json). Bu ortam Supabase PostgreSQL\'e bağlı değildir; canlı yayın için DATABASE_URL ve SESSION_SECRET ekleyin.',
    };
  }
  return {
    mode: 'postgres',
    configured: true,
    connected: lastConnected,
    isVercel,
    envSource: lastEnvSource ?? source,
    errorCode: lastErrorCode,
    missingEnvVars,
    error: lastError,
    persistentWarning: !lastConnected
      ? `PostgreSQL bağlantısı doğrulanamadı (${lastEnvSource ?? source ?? 'DATABASE_URL'}${lastErrorCode ? ` / ${lastErrorCode}` : ''}). db/schema.sql dosyasını Supabase SQL Editor'de çalıştırıp bağlantı adresini ve ağ ayarlarını kontrol edin. Üretimde geçici dosyaya sessiz geri dönüş engellidir.`
      : missingEnvVars.includes('SESSION_SECRET')
        ? 'PostgreSQL bağlı ancak SESSION_SECRET ayarlanmadığı için sunucu yeniden başladığında admin ve üye oturumları kapanır.'
        : undefined,
  };
}

function resetPool(): void {
  if (pool) {
    const stale = pool;
    pool = null;
    poolUrl = null;
    stale.end().catch(() => undefined);
  }
}

export async function initPostgres(): Promise<DatabaseStatus> {
  const { url, source } = resolvePostgresUrl();
  lastEnvSource = source;
  if (!url) {
    resetPool();
    lastConnected = false;
    lastError = undefined;
    lastErrorCode = undefined;
    hydratedOnce = false;
    return getDatabaseStatus();
  }

  const envInfo = getPostgresEnvInfo();
  if (!envInfo.schemeValid) {
    resetPool();
    lastConnected = false;
    lastErrorCode = 'INVALID_DATABASE_URL';
    lastError = sanitizeDbError(envInfo.parseError ?? 'Geçersiz PostgreSQL bağlantı adresi.');
    hydratedOnce = false;
    console.error(`[BARONBET PG] Invalid URL (source=${source}, code=${lastErrorCode}):`, lastError);
    return getDatabaseStatus();
  }

  try {
    if (!pool || poolUrl !== url) {
      resetPool();
      poolUrl = url;
      pool = new Pool({
        connectionString: url,
        ssl: envInfo.sslEnabled ? { rejectUnauthorized: false } : false,
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 6000,
      });
    }
    await pool.query('SELECT 1');
    lastConnected = true;
    lastError = undefined;
    lastErrorCode = undefined;
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : undefined;
    lastConnected = false;
    lastErrorCode = code;
    lastError = sanitizeDbError(err);
    hydratedOnce = false;
    console.error(
      `[BARONBET PG] Connection failed (source=${source}, host=${envInfo.host ?? 'unknown'}, code=${code ?? 'UNKNOWN'}):`,
      lastError
    );
    resetPool();
  }
  return getDatabaseStatus();
}

async function querySafe(text: string, params: unknown[]): Promise<pg.QueryResult | null> {
  if (!pool || !lastConnected) return null;
  try {
    return await pool.query(text, params);
  } catch (err) {
    console.error('[BARONBET PG] Query error:', sanitizeDbError(err));
    return null;
  }
}

function rowToStoredUser(row: Record<string, unknown>): StoredUser {
  const phoneE164 = typeof row.phone_e164 === 'string' && row.phone_e164 ? row.phone_e164 : null;
  const role = (row.role === 'admin' || row.role === 'seller' ? row.role : 'user') as UserRole;
  const chipStock =
    role === 'seller'
      ? Number(row.chip_stock ?? row.chips ?? 0)
      : undefined;
  const payoutFullName = typeof row.payout_full_name === 'string' ? row.payout_full_name : null;
  const payoutMaskedIban = typeof row.payout_masked_iban === 'string' ? row.payout_masked_iban : null;
  const payoutUpdatedAt =
    row.payout_updated_at instanceof Date
      ? row.payout_updated_at.toISOString()
      : typeof row.payout_updated_at === 'string'
        ? row.payout_updated_at
        : new Date().toISOString();

  return {
    id: String(row.id),
    username: String(row.username),
    usernameLower: String(row.username_lower),
    email: typeof row.email === 'string' ? row.email : '',
    emailLower: typeof row.email_lower === 'string' ? row.email_lower : '',
    emailVerified: Boolean(row.email_verified),
    phone: phoneE164 ? maskPhoneE164(phoneE164) : null,
    phoneE164,
    phoneVerified: Boolean(row.phone_verified),
    passwordHash: String(row.password_hash),
    passwordSalt: String(row.password_salt),
    passwordResetAt:
      row.password_reset_at instanceof Date
        ? row.password_reset_at.toISOString()
        : typeof row.password_reset_at === 'string'
          ? row.password_reset_at
          : null,
    tempPasswordHash: typeof row.temp_password_hash === 'string' ? row.temp_password_hash : null,
    tempPasswordSalt: typeof row.temp_password_salt === 'string' ? row.temp_password_salt : null,
    tempPasswordExpiresAt:
      row.temp_password_expires_at instanceof Date
        ? row.temp_password_expires_at.toISOString()
        : typeof row.temp_password_expires_at === 'string'
          ? row.temp_password_expires_at
          : null,
    tempPasswordUsed: Boolean(row.temp_password_used),
    mustChangePassword: Boolean(row.must_change_password),
    failedLoginAttempts: Number(row.failed_login_attempts ?? 0),
    lockedUntil:
      row.locked_until instanceof Date
        ? row.locked_until.toISOString()
        : typeof row.locked_until === 'string'
          ? row.locked_until
          : null,
    lastPasswordChangedAt:
      row.last_password_changed_at instanceof Date
        ? row.last_password_changed_at.toISOString()
        : typeof row.last_password_changed_at === 'string'
          ? row.last_password_changed_at
          : null,
    avatarUrl: typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : 'preset:crown-gold',
    role,
    status: (typeof row.status === 'string' ? row.status : 'active') as AccountStatus,
    reviewStatus: (typeof row.review_status === 'string' ? row.review_status : 'clear') as ReviewStatus,
    riskScore: Number(row.risk_score ?? 0),
    riskLevel: (typeof row.risk_level === 'string' ? row.risk_level : 'low') as RiskLevel,
    riskReasons: Array.isArray(row.risk_reasons) ? (row.risk_reasons as string[]) : [],
    restrictionReason: typeof row.restriction_reason === 'string' ? row.restriction_reason : null,
    deviceIdHash: typeof row.device_id_hash === 'string' ? row.device_id_hash : null,
    signupIpHash: typeof row.signup_ip_hash === 'string' ? row.signup_ip_hash : null,
    welcomeBonusGranted: Boolean(row.welcome_bonus_granted),
    welcomeBonusTxId: typeof row.welcome_bonus_tx_id === 'string' ? row.welcome_bonus_tx_id : null,
    chips: role === 'seller' ? Math.max(0, Math.round(chipStock ?? 0)) : Number(row.chips ?? 0),
    withdrawableBalance: Number(row.withdrawable_balance ?? 0),
    ...(role === 'seller' ? { chipStock: Math.max(0, Math.round(chipStock ?? 0)) } : {}),
    sellerLabel: typeof row.seller_label === 'string' ? row.seller_label : undefined,
    payoutProfile:
      payoutFullName && payoutMaskedIban
        ? { fullName: payoutFullName, maskedIban: payoutMaskedIban, updatedAt: payoutUpdatedAt }
        : null,
    favorites: Array.isArray(row.favorites) ? (row.favorites as string[]) : [],
    freeSpinsByGame:
      row.free_spins_by_game && typeof row.free_spins_by_game === 'object'
        ? (row.free_spins_by_game as Record<string, number>)
        : {},
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? new Date().toISOString()),
    lastActiveAt:
      row.last_active_at instanceof Date
        ? row.last_active_at.toISOString()
        : String(row.last_active_at ?? new Date().toISOString()),
    lastDailyBonusAt:
      row.last_daily_bonus_at instanceof Date
        ? row.last_daily_bonus_at.toISOString()
        : typeof row.last_daily_bonus_at === 'string'
          ? row.last_daily_bonus_at
          : null,
    totalSpins: Number(row.total_spins ?? 0),
    totalWon: Number(row.total_won ?? 0),
    totalWagered: Number(row.total_wagered ?? 0),
    biggestWin: Number(row.biggest_win ?? 0),
  };
}

/**
 * Hydrates in-memory DB cache from PostgreSQL on startup / cold start.
 * Merges safely so existing admin/user records are NEVER wiped by a transient query error.
 */
export async function hydrateFromPostgres(db: DatabaseSchema): Promise<boolean> {
  if (!pool || !lastConnected) return false;
  try {
    // Users (authoritative source when PostgreSQL is connected)
    const usersRes = await pool.query('SELECT * FROM users ORDER BY created_at ASC');
    if (usersRes.rows.length > 0) {
      const merged = new Map<string, StoredUser>();
      for (const u of db.users) merged.set(u.id, u);
      for (const row of usersRes.rows) {
        const mapped = rowToStoredUser(row as Record<string, unknown>);
        merged.set(mapped.id, mapped);
      }
      db.users = Array.from(merged.values());
    }

    // Persistent Admin Credential
    const adminRes = await querySafe('SELECT * FROM admin_credentials WHERE id = 1', []);
    if (adminRes && adminRes.rows.length > 0) {
      const r = adminRes.rows[0] as Record<string, unknown>;
      db.adminCredential = {
        hash: String(r.password_hash),
        salt: String(r.password_salt),
        claimedAt:
          r.claimed_at instanceof Date ? r.claimed_at.toISOString() : String(r.claimed_at ?? new Date().toISOString()),
        claimedByUserId: typeof r.claimed_by_user_id === 'string' ? r.claimed_by_user_id : null,
        claimedByUsername: String(r.claimed_by_username ?? 'Admin'),
      };
    }

    // System Settings
    const settingsRes = await querySafe('SELECT * FROM system_settings WHERE id = 1', []);
    if (settingsRes && settingsRes.rows.length > 0) {
      const r = settingsRes.rows[0] as Record<string, unknown>;
      db.settings = {
        siteAnnouncement: String(r.site_announcement ?? db.settings.siteAnnouncement),
        welcomeChips: Number(r.welcome_chips ?? db.settings.welcomeChips),
        dailyBonusChips: Number(r.daily_bonus_chips ?? db.settings.dailyBonusChips),
        minBet: Number(r.min_bet ?? db.settings.minBet),
        maxBet: Number(r.max_bet ?? db.settings.maxBet),
        maintenanceMode: Boolean(r.maintenance_mode),
        entertainmentNotice: String(r.entertainment_notice ?? db.settings.entertainmentNotice),
        supportTelegram: typeof r.support_telegram === 'string' ? r.support_telegram : db.settings.supportTelegram ?? '',
      };
    }

    // Game Statuses
    const gamesRes = await querySafe('SELECT id, active, total_spins FROM game_statuses', []);
    if (gamesRes) {
      for (const row of gamesRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        db.gameStatuses[id] = {
          id,
          active: Boolean(r.active),
          totalSpins: Number(r.total_spins ?? 0),
        };
      }
    }

    // Revoked Sessions
    const revRes = await querySafe(
      'SELECT jti, expires_at FROM user_sessions WHERE revoked = TRUE AND expires_at > NOW()',
      []
    );
    if (revRes) {
      for (const row of revRes.rows) {
        const r = row as Record<string, unknown>;
        const expMs = r.expires_at instanceof Date ? r.expires_at.getTime() : new Date(String(r.expires_at)).getTime();
        if (Number.isFinite(expMs)) {
          db.revokedSessions[String(r.jti)] = expMs;
        }
      }
    }

    // Welcome Bonus Grants
    const grantsRes = await querySafe('SELECT * FROM welcome_bonus_grants ORDER BY granted_at DESC LIMIT 2000', []);
    if (grantsRes && grantsRes.rows.length > 0) {
      const seen = new Set(db.welcomeBonusGrants.map((g) => g.id));
      for (const row of grantsRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        if (seen.has(id)) continue;
        db.welcomeBonusGrants.push({
          id,
          userId: String(r.user_id),
          verifiedEmailLower: String(r.verified_email_lower),
          verifiedPhoneE164: typeof r.verified_phone_e164 === 'string' ? r.verified_phone_e164 : null,
          amount: Number(r.amount ?? 0),
          txId: String(r.tx_id),
          grantedAt: r.granted_at instanceof Date ? r.granted_at.toISOString() : String(r.granted_at),
        });
      }
    }

    // Account Appeals
    const appealsRes = await querySafe('SELECT * FROM account_appeals ORDER BY created_at DESC LIMIT 500', []);
    if (appealsRes && appealsRes.rows.length > 0) {
      const seen = new Map(db.accountAppeals.map((a) => [a.id, a]));
      for (const row of appealsRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        seen.set(id, {
          id,
          userId: String(r.user_id),
          username: String(r.username),
          reasonShown: String(r.reason_shown),
          message: String(r.message),
          status: (r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending') as AccountAppeal['status'],
          adminNote: typeof r.admin_note === 'string' ? r.admin_note : null,
          resolvedBy: typeof r.resolved_by === 'string' ? r.resolved_by : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          resolvedAt:
            r.resolved_at instanceof Date
              ? r.resolved_at.toISOString()
              : typeof r.resolved_at === 'string'
                ? r.resolved_at
                : null,
        });
      }
      db.accountAppeals = Array.from(seen.values());
    }

    // Admin Audit Logs
    const auditRes = await querySafe('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 500', []);
    if (auditRes && auditRes.rows.length > 0) {
      const seen = new Set(db.adminAuditLogs.map((l) => l.id));
      for (const row of auditRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        if (seen.has(id)) continue;
        db.adminAuditLogs.push({
          id,
          adminId: String(r.admin_id),
          adminName: String(r.admin_name),
          action: String(r.action),
          targetId: typeof r.target_id === 'string' ? r.target_id : null,
          targetName: typeof r.target_name === 'string' ? r.target_name : null,
          note: typeof r.note === 'string' ? r.note : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        });
      }
    }

    // Seller Applications (Parça 6)
    const appsRes = await querySafe('SELECT * FROM seller_applications ORDER BY created_at DESC LIMIT 500', []);
    if (appsRes && appsRes.rows.length > 0) {
      const seen = new Map(db.sellerApplications.map((a) => [a.id, a]));
      for (const row of appsRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        seen.set(id, {
          id,
          userId: String(r.user_id),
          username: String(r.username),
          displayName: String(r.display_name),
          description: String(r.description),
          contactInfo: String(r.contact_info),
          status: (r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending') as SellerApplication['status'],
          adminNote: typeof r.admin_note === 'string' ? r.admin_note : null,
          reviewedBy: typeof r.reviewed_by === 'string' ? r.reviewed_by : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          reviewedAt:
            r.reviewed_at instanceof Date
              ? r.reviewed_at.toISOString()
              : typeof r.reviewed_at === 'string'
                ? r.reviewed_at
                : null,
        });
      }
      db.sellerApplications = Array.from(seen.values());
    }

    // Chat Messages (Parça 6)
    const chatRes = await querySafe('SELECT * FROM chat_messages ORDER BY created_at ASC LIMIT 4000', []);
    if (chatRes && chatRes.rows.length > 0) {
      const seen = new Map(db.chatMessages.map((m) => [m.id, m]));
      for (const row of chatRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        seen.set(id, {
          id,
          conversationId: String(r.conversation_id),
          memberId: String(r.member_id),
          sellerId: String(r.seller_id),
          senderId: String(r.sender_id),
          senderUsername: String(r.sender_username),
          senderRole: (r.sender_role === 'admin' || r.sender_role === 'seller' ? r.sender_role : 'user') as UserRole,
          recipientId: String(r.recipient_id),
          body: String(r.body),
          readAt:
            r.read_at instanceof Date
              ? r.read_at.toISOString()
              : typeof r.read_at === 'string'
                ? r.read_at
                : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        });
      }
      db.chatMessages = Array.from(seen.values());
    }

    // Chip Transactions (social game balance ledger — chronological ascending)
    const txRes = await querySafe('SELECT * FROM chip_transactions ORDER BY created_at DESC LIMIT 5000', []);
    if (txRes && txRes.rows.length > 0) {
      const seen = new Map<string, ChipTransaction>(db.transactions.map((t) => [t.id, t]));
      for (const row of txRes.rows.slice().reverse()) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        seen.set(id, {
          id,
          userId: String(r.user_id),
          type: String(r.type) as ChipTransaction['type'],
          amount: Number(r.amount ?? 0),
          balanceAfter: Number(r.balance_after ?? 0),
          description: String(r.description ?? ''),
          gameId: typeof r.game_id === 'string' ? r.game_id : undefined,
          actorId: typeof r.actor_id === 'string' ? r.actor_id : undefined,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        });
      }
      db.transactions = Array.from(seen.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }

    // Spin Records (social game statistics — chronological ascending)
    const spinsRes = await querySafe('SELECT * FROM spin_records ORDER BY created_at DESC LIMIT 3000', []);
    if (spinsRes && spinsRes.rows.length > 0) {
      const seen = new Map<string, SpinRecord>(db.spins.map((s) => [s.id, s]));
      for (const row of spinsRes.rows.slice().reverse()) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        const payload =
          r.payload && typeof r.payload === 'object' ? (r.payload as Partial<SpinRecord>) : {};
        seen.set(id, {
          ...(payload as SpinRecord),
          id,
          userId: String(r.user_id),
          gameId: String(r.game_id),
          gameName: String(r.game_name),
          bet: Number(r.bet ?? payload.bet ?? 0),
          totalWin: Number(r.total_win ?? payload.totalWin ?? 0),
          netDelta: Number(r.net_delta ?? payload.netDelta ?? 0),
          winTier: (String(r.win_tier ?? payload.winTier ?? 'none') as SpinRecord['winTier']),
          isFreeSpin:
            typeof r.is_free_spin === 'boolean'
              ? r.is_free_spin
              : Boolean(payload.isFreeSpin),
          cols: Number(payload.cols ?? 5),
          rows: Number(payload.rows ?? 3),
          mechanic: (payload.mechanic ?? 'paylines') as SpinRecord['mechanic'],
          grid: Array.isArray(payload.grid) ? payload.grid : [],
          winningLines: Array.isArray(payload.winningLines) ? payload.winningLines : [],
          scatterWin: payload.scatterWin ?? null,
          withdrawableAdded: 0,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        });
      }
      db.spins = Array.from(seen.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }

    // Active Email OTP Verification Codes (survives serverless cold starts)
    const emailRes = await querySafe(
      'SELECT * FROM email_verification_codes WHERE used = FALSE AND expires_at > NOW() ORDER BY created_at DESC LIMIT 500',
      []
    );
    if (emailRes && emailRes.rows.length > 0) {
      for (const row of emailRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        db.emailCodes[id] = {
          id,
          userId: typeof r.user_id === 'string' ? r.user_id : null,
          emailLower: String(r.email_lower),
          codeHash: String(r.code_hash),
          codeSalt: String(r.code_salt),
          purpose: r.purpose === 'password_reset' ? 'password_reset' : 'register',
          attempts: Number(r.attempts ?? 0),
          maxAttempts: Number(r.max_attempts ?? 5),
          used: Boolean(r.used),
          ipHash: typeof r.ip_hash === 'string' ? r.ip_hash : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          expiresAt: r.expires_at instanceof Date ? r.expires_at.toISOString() : String(r.expires_at),
        };
      }
    }

    // Abuse Reports (Parça 6)
    const repRes = await querySafe('SELECT * FROM abuse_reports ORDER BY created_at DESC LIMIT 1000', []);
    if (repRes && repRes.rows.length > 0) {
      const seen = new Map(db.abuseReports.map((a) => [a.id, a]));
      for (const row of repRes.rows) {
        const r = row as Record<string, unknown>;
        const id = String(r.id);
        seen.set(id, {
          id,
          reporterId: String(r.reporter_id),
          reporterUsername: String(r.reporter_username),
          reportedUserId: String(r.reported_user_id),
          reportedUsername: String(r.reported_username),
          conversationId: String(r.conversation_id),
          messageId: typeof r.message_id === 'string' ? r.message_id : null,
          reason: String(r.reason),
          status: (r.status === 'resolved' || r.status === 'dismissed' ? r.status : 'pending') as AbuseReport['status'],
          adminNote: typeof r.admin_note === 'string' ? r.admin_note : null,
          resolvedBy: typeof r.resolved_by === 'string' ? r.resolved_by : null,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
          resolvedAt:
            r.resolved_at instanceof Date
              ? r.resolved_at.toISOString()
              : typeof r.resolved_at === 'string'
                ? r.resolved_at
                : null,
        });
      }
      db.abuseReports = Array.from(seen.values());
    }

    hydratedOnce = true;
    return true;
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : undefined;
    lastErrorCode = code;
    lastError = sanitizeDbError(err);
    console.error(
      `[BARONBET PG] Hydration failed (is db/schema.sql applied?, code=${code ?? 'UNKNOWN'}):`,
      lastError
    );
    return false;
  }
}

export async function ensurePostgresHydrated(db: DatabaseSchema): Promise<void> {
  if (!getPostgresUrl()) return;
  if (!lastConnected) {
    await initPostgres();
  }
  if (!lastConnected || hydratedOnce) return;
  if (!hydratePromise) {
    hydratePromise = hydrateFromPostgres(db).finally(() => {
      hydratePromise = null;
    });
  }
  await hydratePromise;
}

export async function findUserInPostgresById(userId: string): Promise<StoredUser | null> {
  const res = await querySafe('SELECT * FROM users WHERE id = $1 LIMIT 1', [userId]);
  if (!res || res.rows.length === 0) return null;
  return rowToStoredUser(res.rows[0] as Record<string, unknown>);
}

export async function findUserInPostgresByIdentifier(
  identifierLower: string,
  phoneE164: string | null
): Promise<StoredUser | null> {
  const res = phoneE164
    ? await querySafe(
        'SELECT * FROM users WHERE username_lower = $1 OR email_lower = $1 OR phone_e164 = $2 LIMIT 1',
        [identifierLower, phoneE164]
      )
    : await querySafe(
        'SELECT * FROM users WHERE username_lower = $1 OR email_lower = $1 LIMIT 1',
        [identifierLower]
      );
  if (!res || res.rows.length === 0) return null;
  return rowToStoredUser(res.rows[0] as Record<string, unknown>);
}

export async function isSessionRevokedInPostgres(jti: string): Promise<boolean> {
  const res = await querySafe('SELECT revoked FROM user_sessions WHERE jti = $1 LIMIT 1', [jti]);
  if (!res || res.rows.length === 0) return false;
  return Boolean((res.rows[0] as Record<string, unknown>).revoked);
}

export async function syncAdminCredentialToPostgres(cred: {
  hash: string;
  salt: string;
  claimedAt: string;
  claimedByUserId?: string | null;
  claimedByUsername: string;
}): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO admin_credentials (id, password_hash, password_salt, claimed_at, claimed_by_user_id, claimed_by_username)
     VALUES (1, $1, $2, $3, $4, $5)
     ON CONFLICT (id) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       password_salt = EXCLUDED.password_salt,
       claimed_at = EXCLUDED.claimed_at,
       claimed_by_user_id = EXCLUDED.claimed_by_user_id,
       claimed_by_username = EXCLUDED.claimed_by_username`,
    [cred.hash, cred.salt, cred.claimedAt, cred.claimedByUserId ?? null, cred.claimedByUsername]
  );
  return Boolean(res);
}

export async function syncSettingsToPostgres(settings: SystemSettings): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO system_settings (id, site_announcement, welcome_chips, daily_bonus_chips, min_bet, max_bet, maintenance_mode, entertainment_notice, support_telegram)
     VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       site_announcement = EXCLUDED.site_announcement,
       welcome_chips = EXCLUDED.welcome_chips,
       daily_bonus_chips = EXCLUDED.daily_bonus_chips,
       min_bet = EXCLUDED.min_bet,
       max_bet = EXCLUDED.max_bet,
       maintenance_mode = EXCLUDED.maintenance_mode,
       entertainment_notice = EXCLUDED.entertainment_notice,
       support_telegram = EXCLUDED.support_telegram`,
    [
      settings.siteAnnouncement,
      settings.welcomeChips,
      settings.dailyBonusChips,
      settings.minBet,
      settings.maxBet,
      settings.maintenanceMode,
      settings.entertainmentNotice,
      settings.supportTelegram ?? null,
    ]
  );
  return Boolean(res);
}

export async function syncGameStatusToPostgres(gs: PublicGameStatus): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO game_statuses (id, active, total_spins)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET active = EXCLUDED.active, total_spins = EXCLUDED.total_spins`,
    [gs.id, gs.active, gs.totalSpins]
  );
  return Boolean(res);
}

export async function syncUserToPostgres(user: StoredUser): Promise<boolean> {
  if (!pool || !lastConnected) return false;
  const baseValues = [
    user.id,
    user.username,
    user.usernameLower,
    user.email,
    user.emailLower,
    Boolean(user.emailVerified),
    user.phoneE164 ?? null,
    Boolean(user.phoneVerified),
    user.passwordHash,
    user.passwordSalt,
    user.passwordResetAt ?? null,
    user.avatarUrl,
    user.role,
    user.status,
    user.reviewStatus ?? 'clear',
    user.riskScore ?? 0,
    user.riskLevel ?? 'low',
    JSON.stringify(user.riskReasons ?? []),
    user.restrictionReason ?? null,
    user.deviceIdHash ?? null,
    user.signupIpHash ?? null,
    Boolean(user.welcomeBonusGranted),
    user.welcomeBonusTxId ?? null,
    user.chips,
    user.withdrawableBalance ?? 0,
    user.chipStock ?? null,
    user.sellerLabel ?? null,
    user.payoutProfile?.fullName ?? null,
    user.payoutProfile?.maskedIban ?? null,
    user.payoutProfile?.updatedAt ?? null,
    JSON.stringify(user.favorites ?? []),
    JSON.stringify(user.freeSpinsByGame ?? {}),
    user.createdAt,
    user.lastActiveAt,
    user.lastDailyBonusAt ?? null,
    user.totalSpins,
    user.totalWon,
    user.totalWagered,
    user.biggestWin,
  ];
  try {
    await pool.query(
      `INSERT INTO users (
        id, username, username_lower, email, email_lower, email_verified,
        phone_e164, phone_verified, password_hash, password_salt, password_reset_at,
        avatar_url, role, status, review_status, risk_score, risk_level, risk_reasons,
        restriction_reason, device_id_hash, signup_ip_hash,
        welcome_bonus_granted, welcome_bonus_tx_id,
        chips, withdrawable_balance, chip_stock, seller_label,
        payout_full_name, payout_masked_iban, payout_updated_at,
        favorites, free_spins_by_game, created_at, last_active_at, last_daily_bonus_at,
        total_spins, total_won, total_wagered, biggest_win,
        temp_password_hash, temp_password_salt, temp_password_expires_at, temp_password_used,
        must_change_password, failed_login_attempts, locked_until, last_password_changed_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,$11,
        $12,$13,$14,$15,$16,$17,$18::jsonb,
        $19,$20,$21,
        $22,$23,
        $24,$25,$26,$27,
        $28,$29,$30,
        $31::jsonb,$32::jsonb,$33,$34,$35,
        $36,$37,$38,$39,
        $40,$41,$42,$43,
        $44,$45,$46,$47
      )
      ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        username_lower = EXCLUDED.username_lower,
        email = EXCLUDED.email,
        email_lower = EXCLUDED.email_lower,
        email_verified = EXCLUDED.email_verified,
        phone_e164 = EXCLUDED.phone_e164,
        phone_verified = EXCLUDED.phone_verified,
        password_hash = EXCLUDED.password_hash,
        password_salt = EXCLUDED.password_salt,
        password_reset_at = EXCLUDED.password_reset_at,
        avatar_url = EXCLUDED.avatar_url,
        role = EXCLUDED.role,
        status = EXCLUDED.status,
        review_status = EXCLUDED.review_status,
        risk_score = EXCLUDED.risk_score,
        risk_level = EXCLUDED.risk_level,
        risk_reasons = EXCLUDED.risk_reasons,
        restriction_reason = EXCLUDED.restriction_reason,
        device_id_hash = EXCLUDED.device_id_hash,
        signup_ip_hash = EXCLUDED.signup_ip_hash,
        welcome_bonus_granted = EXCLUDED.welcome_bonus_granted,
        welcome_bonus_tx_id = EXCLUDED.welcome_bonus_tx_id,
        chips = EXCLUDED.chips,
        withdrawable_balance = EXCLUDED.withdrawable_balance,
        chip_stock = EXCLUDED.chip_stock,
        seller_label = EXCLUDED.seller_label,
        payout_full_name = EXCLUDED.payout_full_name,
        payout_masked_iban = EXCLUDED.payout_masked_iban,
        payout_updated_at = EXCLUDED.payout_updated_at,
        favorites = EXCLUDED.favorites,
        free_spins_by_game = EXCLUDED.free_spins_by_game,
        last_active_at = EXCLUDED.last_active_at,
        last_daily_bonus_at = EXCLUDED.last_daily_bonus_at,
        total_spins = EXCLUDED.total_spins,
        total_won = EXCLUDED.total_won,
        total_wagered = EXCLUDED.total_wagered,
        biggest_win = EXCLUDED.biggest_win,
        temp_password_hash = EXCLUDED.temp_password_hash,
        temp_password_salt = EXCLUDED.temp_password_salt,
        temp_password_expires_at = EXCLUDED.temp_password_expires_at,
        temp_password_used = EXCLUDED.temp_password_used,
        must_change_password = EXCLUDED.must_change_password,
        failed_login_attempts = EXCLUDED.failed_login_attempts,
        locked_until = EXCLUDED.locked_until,
        last_password_changed_at = EXCLUDED.last_password_changed_at`,
      [
        ...baseValues,
        user.tempPasswordHash ?? null,
        user.tempPasswordSalt ?? null,
        user.tempPasswordExpiresAt ?? null,
        Boolean(user.tempPasswordUsed),
        Boolean(user.mustChangePassword),
        Math.max(0, user.failedLoginAttempts ?? 0),
        user.lockedUntil ?? null,
        user.lastPasswordChangedAt ?? null,
      ]
    );
    return true;
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '42703') {
      // Older schema without temp_password_* columns yet — fall back to core columns
      const res = await querySafe(
        `INSERT INTO users (
          id, username, username_lower, email, email_lower, email_verified,
          phone_e164, phone_verified, password_hash, password_salt, password_reset_at,
          avatar_url, role, status, review_status, risk_score, risk_level, risk_reasons,
          restriction_reason, device_id_hash, signup_ip_hash,
          welcome_bonus_granted, welcome_bonus_tx_id,
          chips, withdrawable_balance, chip_stock, seller_label,
          payout_full_name, payout_masked_iban, payout_updated_at,
          favorites, free_spins_by_game, created_at, last_active_at, last_daily_bonus_at,
          total_spins, total_won, total_wagered, biggest_win
        ) VALUES (
          $1,$2,$3,$4,$5,$6,
          $7,$8,$9,$10,$11,
          $12,$13,$14,$15,$16,$17,$18::jsonb,
          $19,$20,$21,
          $22,$23,
          $24,$25,$26,$27,
          $28,$29,$30,
          $31::jsonb,$32::jsonb,$33,$34,$35,
          $36,$37,$38,$39
        )
        ON CONFLICT (id) DO UPDATE SET
          username = EXCLUDED.username,
          username_lower = EXCLUDED.username_lower,
          email = EXCLUDED.email,
          email_lower = EXCLUDED.email_lower,
          email_verified = EXCLUDED.email_verified,
          phone_e164 = EXCLUDED.phone_e164,
          phone_verified = EXCLUDED.phone_verified,
          password_hash = EXCLUDED.password_hash,
          password_salt = EXCLUDED.password_salt,
          password_reset_at = EXCLUDED.password_reset_at,
          avatar_url = EXCLUDED.avatar_url,
          role = EXCLUDED.role,
          status = EXCLUDED.status,
          review_status = EXCLUDED.review_status,
          risk_score = EXCLUDED.risk_score,
          risk_level = EXCLUDED.risk_level,
          risk_reasons = EXCLUDED.risk_reasons,
          restriction_reason = EXCLUDED.restriction_reason,
          device_id_hash = EXCLUDED.device_id_hash,
          signup_ip_hash = EXCLUDED.signup_ip_hash,
          welcome_bonus_granted = EXCLUDED.welcome_bonus_granted,
          welcome_bonus_tx_id = EXCLUDED.welcome_bonus_tx_id,
          chips = EXCLUDED.chips,
          withdrawable_balance = EXCLUDED.withdrawable_balance,
          chip_stock = EXCLUDED.chip_stock,
          seller_label = EXCLUDED.seller_label,
          payout_full_name = EXCLUDED.payout_full_name,
          payout_masked_iban = EXCLUDED.payout_masked_iban,
          payout_updated_at = EXCLUDED.payout_updated_at,
          favorites = EXCLUDED.favorites,
          free_spins_by_game = EXCLUDED.free_spins_by_game,
          last_active_at = EXCLUDED.last_active_at,
          last_daily_bonus_at = EXCLUDED.last_daily_bonus_at,
          total_spins = EXCLUDED.total_spins,
          total_won = EXCLUDED.total_won,
          total_wagered = EXCLUDED.total_wagered,
          biggest_win = EXCLUDED.biggest_win`,
        baseValues
      );
      return Boolean(res);
    }
    console.error('[BARONBET PG] syncUserToPostgres failed:', sanitizeDbError(err));
    return false;
  }
}

export async function syncTransactionToPostgres(tx: ChipTransaction): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO chip_transactions (id, user_id, type, amount, balance_after, description, game_id, actor_id, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (id) DO NOTHING`,
    [
      tx.id,
      tx.userId,
      tx.type,
      tx.amount,
      tx.balanceAfter,
      tx.description,
      tx.gameId ?? null,
      tx.actorId ?? null,
      tx.createdAt,
    ]
  );
  return Boolean(res);
}

export async function syncSpinRecordToPostgres(spin: SpinRecord): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO spin_records (id, user_id, game_id, game_name, bet, total_win, net_delta, win_tier, payload, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)
     ON CONFLICT (id) DO NOTHING`,
    [
      spin.id,
      spin.userId,
      spin.gameId,
      spin.gameName,
      spin.bet,
      spin.totalWin,
      spin.netDelta,
      spin.winTier,
      JSON.stringify({ ...spin, withdrawableAdded: 0 }),
      spin.createdAt,
    ]
  );
  return Boolean(res);
}

export async function syncSessionToPostgres(jti: string, userId: string, expiresAtMs: number): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO user_sessions (jti, user_id, revoked, expires_at)
     VALUES ($1,$2,FALSE,$3)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, userId, new Date(expiresAtMs).toISOString()]
  );
  return Boolean(res);
}

export async function revokeSessionInPostgres(jti: string): Promise<boolean> {
  const res = await querySafe(`UPDATE user_sessions SET revoked = TRUE WHERE jti = $1`, [jti]);
  return Boolean(res);
}

export async function syncEmailCodeToPostgres(rec: EmailOtpChallenge): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO email_verification_codes (id, user_id, email_lower, code_hash, code_salt, purpose, attempts, max_attempts, used, ip_hash, created_at, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET attempts = EXCLUDED.attempts, used = EXCLUDED.used`,
    [
      rec.id,
      rec.userId ?? null,
      rec.emailLower,
      rec.codeHash,
      rec.codeSalt,
      rec.purpose,
      rec.attempts,
      rec.maxAttempts,
      rec.used,
      rec.ipHash ?? null,
      rec.createdAt,
      rec.expiresAt,
    ]
  );
  return Boolean(res);
}

export async function syncWelcomeBonusGrantToPostgres(grant: WelcomeBonusGrant): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO welcome_bonus_grants (id, user_id, verified_email_lower, verified_phone_e164, amount, tx_id, granted_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (id) DO NOTHING`,
    [
      grant.id,
      grant.userId,
      grant.verifiedEmailLower,
      grant.verifiedPhoneE164 ?? null,
      grant.amount,
      grant.txId,
      grant.grantedAt,
    ]
  );
  return Boolean(res);
}

export async function syncAppealToPostgres(appeal: AccountAppeal): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO account_appeals (id, user_id, username, reason_shown, message, status, admin_note, resolved_by, created_at, resolved_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, admin_note = EXCLUDED.admin_note, resolved_by = EXCLUDED.resolved_by, resolved_at = EXCLUDED.resolved_at`,
    [
      appeal.id,
      appeal.userId,
      appeal.username,
      appeal.reasonShown,
      appeal.message,
      appeal.status,
      appeal.adminNote ?? null,
      appeal.resolvedBy ?? null,
      appeal.createdAt,
      appeal.resolvedAt ?? null,
    ]
  );
  return Boolean(res);
}

export async function syncRiskSignalToPostgres(sig: RiskSignal): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO risk_signals (id, user_id, signal_type, severity, score_delta, detail, meta, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
     ON CONFLICT (id) DO NOTHING`,
    [
      sig.id,
      sig.userId ?? null,
      sig.signalType,
      sig.severity,
      sig.scoreDelta,
      sig.detail,
      JSON.stringify(sig.meta ?? {}),
      sig.createdAt,
    ]
  );
  return Boolean(res);
}

export async function syncAuditLogToPostgres(log: AdminAuditLog): Promise<boolean> {
  const res = await querySafe(
    `INSERT INTO admin_audit_logs (id, admin_id, admin_name, action, target_id, target_name, note, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (id) DO NOTHING`,
    [
      log.id,
      log.adminId,
      log.adminName,
      log.action,
      log.targetId ?? null,
      log.targetName ?? null,
      log.note ?? null,
      log.createdAt,
    ]
  );
  return Boolean(res);
}

export async function atomicWelcomeBonusInPostgres(grant: WelcomeBonusGrant): Promise<boolean> {
  if (!pool || !lastConnected) return true;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO welcome_bonus_grants (id, user_id, verified_email_lower, verified_phone_e164, amount, tx_id, granted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        grant.id,
        grant.userId,
        grant.verifiedEmailLower,
        grant.verifiedPhoneE164 ?? null,
        grant.amount,
        grant.txId,
        grant.grantedAt,
      ]
    );
    await client.query(
      `UPDATE users SET chips = chips + $2, welcome_bonus_granted = TRUE, welcome_bonus_tx_id = $3 WHERE id = $1`,
      [grant.userId, grant.amount, grant.txId]
    );
    await client.query('COMMIT');
    return true;
  } catch {
    await client.query('ROLLBACK').catch(() => undefined);
    return false;
  } finally {
    client.release();
  }
}

export async function syncSellerApplicationToPostgres(app: SellerApplication): Promise<void> {
  await querySafe(
    `INSERT INTO seller_applications (id, user_id, username, display_name, description, contact_info, status, admin_note, reviewed_by, created_at, reviewed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       admin_note = EXCLUDED.admin_note,
       reviewed_by = EXCLUDED.reviewed_by,
       reviewed_at = EXCLUDED.reviewed_at`,
    [
      app.id,
      app.userId,
      app.username,
      app.displayName,
      app.description,
      app.contactInfo,
      app.status,
      app.adminNote ?? null,
      app.reviewedBy ?? null,
      app.createdAt,
      app.reviewedAt ?? null,
    ]
  );
}

export async function syncChatMessageToPostgres(msg: ChatMessage): Promise<void> {
  await querySafe(
    `INSERT INTO chat_messages (id, conversation_id, member_id, seller_id, sender_id, sender_username, sender_role, recipient_id, body, read_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET read_at = EXCLUDED.read_at`,
    [
      msg.id,
      msg.conversationId,
      msg.memberId,
      msg.sellerId,
      msg.senderId,
      msg.senderUsername,
      msg.senderRole,
      msg.recipientId,
      msg.body,
      msg.readAt ?? null,
      msg.createdAt,
    ]
  );
}

export async function markConversationReadInPostgres(conversationId: string, recipientId: string, readAt: string): Promise<void> {
  await querySafe(
    `UPDATE chat_messages SET read_at = $3 WHERE conversation_id = $1 AND recipient_id = $2 AND read_at IS NULL`,
    [conversationId, recipientId, readAt]
  );
}

export async function syncAbuseReportToPostgres(rep: AbuseReport): Promise<void> {
  await querySafe(
    `INSERT INTO abuse_reports (id, reporter_id, reporter_username, reported_user_id, reported_username, conversation_id, message_id, reason, status, admin_note, resolved_by, created_at, resolved_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       admin_note = EXCLUDED.admin_note,
       resolved_by = EXCLUDED.resolved_by,
       resolved_at = EXCLUDED.resolved_at`,
    [
      rep.id,
      rep.reporterId,
      rep.reporterUsername,
      rep.reportedUserId,
      rep.reportedUsername,
      rep.conversationId,
      rep.messageId ?? null,
      rep.reason,
      rep.status,
      rep.adminNote ?? null,
      rep.resolvedBy ?? null,
      rep.createdAt,
      rep.resolvedAt ?? null,
    ]
  );
}

