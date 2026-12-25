import pg from 'pg';
import type {
  AccountAppeal,
  AdminAuditLog,
  ChipTransaction,
  DatabaseStatus,
  RiskSignal,
  WelcomeBonusGrant,
} from '../src/shared/types.ts';
import type { EmailOtpChallenge, StoredUser } from './store.ts';

const { Pool } = pg;

let pool: pg.Pool | null = null;
let lastConnected = false;
let lastError: string | undefined;

export function getPostgresUrl(): string {
  return (process.env.DATABASE_URL ?? '').trim();
}

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function getDatabaseStatus(): DatabaseStatus {
  const url = getPostgresUrl();
  const isProd = isProductionRuntime();
  if (!url) {
    return {
      mode: 'local_file',
      configured: false,
      connected: false,
      persistentWarning: isProd
        ? 'Canlı ortamda DATABASE_URL tanımlı değil. Verilerin kalıcı olması için Supabase PostgreSQL bağlantısı zorunludur.'
        : 'Yerel geliştirme dosyası (data/baronbet-db.json) aktif. Canlı yayın için Supabase PostgreSQL (DATABASE_URL) ekleyin.',
    };
  }
  return {
    mode: 'postgres',
    configured: true,
    connected: lastConnected,
    error: lastError,
    persistentWarning: !lastConnected
      ? 'DATABASE_URL tanımlı ancak PostgreSQL bağlantısı henüz doğrulanamadı. db/schema.sql dosyasını çalıştırıp bağlantı adresini kontrol edin.'
      : undefined,
  };
}

export async function initPostgres(): Promise<DatabaseStatus> {
  const url = getPostgresUrl();
  if (!url) {
    lastConnected = false;
    lastError = undefined;
    return getDatabaseStatus();
  }
  try {
    if (!pool) {
      pool = new Pool({
        connectionString: url,
        ssl: url.includes('localhost') || url.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 6000,
      });
    }
    await pool.query('SELECT 1');
    lastConnected = true;
    lastError = undefined;
  } catch (err) {
    lastConnected = false;
    lastError = err instanceof Error ? err.message : String(err);
    console.error('[BARONBET PG] Connection failed:', lastError);
  }
  return getDatabaseStatus();
}

async function querySafe(text: string, params: unknown[]): Promise<pg.QueryResult | null> {
  if (!pool || !lastConnected) return null;
  try {
    return await pool.query(text, params);
  } catch (err) {
    console.error('[BARONBET PG] Query error:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function syncUserToPostgres(user: StoredUser): Promise<void> {
  await querySafe(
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
    [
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
    ]
  );
}

export async function syncTransactionToPostgres(tx: ChipTransaction): Promise<void> {
  await querySafe(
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
}

export async function syncSessionToPostgres(jti: string, userId: string, expiresAtMs: number): Promise<void> {
  await querySafe(
    `INSERT INTO user_sessions (jti, user_id, revoked, expires_at)
     VALUES ($1,$2,FALSE,$3)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, userId, new Date(expiresAtMs).toISOString()]
  );
}

export async function revokeSessionInPostgres(jti: string): Promise<void> {
  await querySafe(`UPDATE user_sessions SET revoked = TRUE WHERE jti = $1`, [jti]);
}

export async function syncEmailCodeToPostgres(rec: EmailOtpChallenge): Promise<void> {
  await querySafe(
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
}

export async function syncWelcomeBonusGrantToPostgres(grant: WelcomeBonusGrant): Promise<void> {
  await querySafe(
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
}

export async function syncAppealToPostgres(appeal: AccountAppeal): Promise<void> {
  await querySafe(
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
}

export async function syncRiskSignalToPostgres(sig: RiskSignal): Promise<void> {
  await querySafe(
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
}

export async function syncAuditLogToPostgres(log: AdminAuditLog): Promise<void> {
  await querySafe(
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
}

export async function atomicWelcomeBonusInPostgres(grant: WelcomeBonusGrant): Promise<boolean> {
  if (!pool || !lastConnected) return true; // local file mode handles atomicity via writeQueue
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
