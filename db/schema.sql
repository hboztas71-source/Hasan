-- BARONBET Durable PostgreSQL / Supabase Migration Schema
-- Tüm CREATE TABLE, ALTER TABLE ve CREATE INDEX komutları tek bir dosyadadır.
-- Hem dosyanın tamamını tek seferde hem de her PARÇA bölümünü sırayla ayrı ayrı çalıştırabilirsiniz.
-- Mevcut system_settings tablosu ve içindeki veriler korunur (CREATE TABLE IF NOT EXISTS).
-- Mevcut kurulumlarda eski tablolara yeni kolonlar index oluşturulmadan ÖNCE güvenle eklenir.

-- ============================================================================
-- PARÇA 1: Çekirdek Kullanıcılar, Admin Kimlik Bilgisi ve Oturumlar
-- Bağımlılık: Yok (ilk çalıştırılması gereken parça)
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id                    TEXT PRIMARY KEY,
  username              VARCHAR(24) NOT NULL,
  username_lower        VARCHAR(24) NOT NULL UNIQUE,
  email                 VARCHAR(120),
  email_lower           VARCHAR(120) UNIQUE,
  email_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  phone_e164            VARCHAR(20) UNIQUE,
  phone_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash         TEXT NOT NULL,
  password_salt         TEXT NOT NULL,
  password_reset_at     TIMESTAMPTZ,
  avatar_url            TEXT NOT NULL DEFAULT 'preset:crown-gold',
  role                  VARCHAR(16) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'seller', 'admin')),
  status                VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('pending_verification', 'active', 'under_review', 'suspended', 'banned')),
  review_status         VARCHAR(24) NOT NULL DEFAULT 'clear' CHECK (review_status IN ('clear', 'under_review', 'cleared', 'restricted')),
  risk_score            INTEGER NOT NULL DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_level            VARCHAR(16) NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'medium', 'high')),
  risk_reasons          JSONB NOT NULL DEFAULT '[]'::jsonb,
  restriction_reason    TEXT,
  device_id_hash        TEXT,
  signup_ip_hash        TEXT,
  welcome_bonus_granted BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_bonus_tx_id   TEXT,
  chips                 BIGINT NOT NULL DEFAULT 0 CHECK (chips >= 0),
  withdrawable_balance  BIGINT NOT NULL DEFAULT 0 CHECK (withdrawable_balance >= 0),
  chip_stock            BIGINT CHECK (chip_stock IS NULL OR chip_stock >= 0),
  seller_label          VARCHAR(60),
  payout_full_name      VARCHAR(80),
  payout_masked_iban    VARCHAR(40),
  payout_updated_at     TIMESTAMPTZ,
  favorites             JSONB NOT NULL DEFAULT '[]'::jsonb,
  free_spins_by_game    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_daily_bonus_at   TIMESTAMPTZ,
  total_spins           INTEGER NOT NULL DEFAULT 0,
  total_won             BIGINT NOT NULL DEFAULT 0,
  total_wagered         BIGINT NOT NULL DEFAULT 0,
  biggest_win           BIGINT NOT NULL DEFAULT 0
);

-- Eski kurulumlarda users indexlerinden ÖNCE eksik kolonları güvenle ekle
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS review_status VARCHAR(24) NOT NULL DEFAULT 'clear';
ALTER TABLE users ADD COLUMN IF NOT EXISTS risk_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS risk_level VARCHAR(16) NOT NULL DEFAULT 'low';
ALTER TABLE users ADD COLUMN IF NOT EXISTS risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS restriction_reason TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS device_id_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_ip_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_bonus_granted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_bonus_tx_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS temp_password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS temp_password_salt TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS temp_password_expires_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS temp_password_used BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_password_changed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);
CREATE INDEX IF NOT EXISTS idx_users_risk_level ON users(risk_level, status);
CREATE INDEX IF NOT EXISTS idx_users_device_hash ON users(device_id_hash);

-- Single-row persistent admin credential (survives Vercel cold starts and server restarts)
CREATE TABLE IF NOT EXISTS admin_credentials (
  id                  INTEGER PRIMARY KEY CHECK (id = 1),
  password_hash       TEXT NOT NULL,
  password_salt       TEXT NOT NULL,
  claimed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_by_user_id  TEXT REFERENCES users(id) ON DELETE SET NULL,
  claimed_by_username VARCHAR(24) NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
  jti         TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revoked     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);

-- Parça 1 Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 1 HATASI: public.users tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.admin_credentials') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 1 HATASI: public.admin_credentials tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.user_sessions') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 1 HATASI: public.user_sessions tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 1 OK: users, admin_credentials, user_sessions ve indexler hazır.';
END $$;

-- ============================================================================
-- PARÇA 2: Doğrulama Kodları (E-posta 6 Haneli OTP & SMS OTP)
-- Bağımlılık: PARÇA 1 (public.users)
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 2 ÖNKOŞUL HATASI: Önce PARÇA 1 çalıştırılmalı (public.users eksik).';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS phone_otp_challenges (
  id          TEXT PRIMARY KEY,
  phone_e164  VARCHAR(20) NOT NULL,
  code_hash   TEXT NOT NULL,
  code_salt   TEXT NOT NULL,
  purpose     VARCHAR(24) NOT NULL DEFAULT 'register',
  attempts    INTEGER NOT NULL DEFAULT 0,
  used        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_phone_otp_phone ON phone_otp_challenges(phone_e164, created_at DESC);

-- Email 6-digit OTP verification codes (register + password_reset)
CREATE TABLE IF NOT EXISTS email_verification_codes (
  id           TEXT PRIMARY KEY,
  user_id      TEXT REFERENCES users(id) ON DELETE CASCADE,
  email_lower  VARCHAR(120) NOT NULL,
  code_hash    TEXT NOT NULL,
  code_salt    TEXT NOT NULL,
  purpose      VARCHAR(24) NOT NULL CHECK (purpose IN ('register', 'password_reset')),
  attempts     INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  used         BOOLEAN NOT NULL DEFAULT FALSE,
  ip_hash      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at   TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_codes_lookup ON email_verification_codes(email_lower, purpose, created_at DESC);

-- Parça 2 Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.phone_otp_challenges') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 2 HATASI: public.phone_otp_challenges tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.email_verification_codes') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 2 HATASI: public.email_verification_codes tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 2 OK: phone_otp_challenges, email_verification_codes ve indexler hazır.';
END $$;

-- ============================================================================
-- PARÇA 3: Sistem Ayarları (Mevcut system_settings korunur), Oyun Durumları ve İşlem Geçmişi
-- Bağımlılık: PARÇA 1 (public.users)
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 ÖNKOŞUL HATASI: Önce PARÇA 1 çalıştırılmalı (public.users eksik).';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS system_settings (
  id                    INTEGER PRIMARY KEY CHECK (id = 1),
  site_announcement     TEXT NOT NULL,
  welcome_chips         INTEGER NOT NULL DEFAULT 50,
  daily_bonus_chips     INTEGER NOT NULL DEFAULT 50,
  min_bet               INTEGER NOT NULL DEFAULT 1,
  max_bet               INTEGER NOT NULL DEFAULT 2500,
  maintenance_mode      BOOLEAN NOT NULL DEFAULT FALSE,
  entertainment_notice  TEXT NOT NULL,
  support_telegram      VARCHAR(120)
);

-- Mevcut system_settings tablosuna zarar vermeden support_telegram kolonunu ekler
ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS support_telegram VARCHAR(120);

CREATE TABLE IF NOT EXISTS game_statuses (
  id          TEXT PRIMARY KEY,
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  total_spins INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chip_transactions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(40) NOT NULL,
  amount        BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  description   TEXT NOT NULL,
  game_id       TEXT,
  actor_id      TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chip_tx_user_created ON chip_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chip_tx_created ON chip_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_statuses_active ON game_statuses(active);

CREATE TABLE IF NOT EXISTS spin_records (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id     TEXT NOT NULL,
  game_name   TEXT NOT NULL,
  bet         INTEGER NOT NULL,
  total_win   INTEGER NOT NULL,
  net_delta   INTEGER NOT NULL,
  win_tier    VARCHAR(16) NOT NULL,
  is_free_spin BOOLEAN NOT NULL DEFAULT FALSE,
  payload     JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Eski kurulumlarda spin_records.is_free_spin kolonunu güvenle ekle
ALTER TABLE spin_records ADD COLUMN IF NOT EXISTS is_free_spin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_spin_records_user ON spin_records(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_spin_records_game_created ON spin_records(game_id, created_at DESC);

-- Sosyal oyun istatistikleri özeti (yalnızca ücretsiz, nakde çevrilemeyen sosyal oyun çipi)
CREATE TABLE IF NOT EXISTS social_game_stats (
  game_id         TEXT PRIMARY KEY,
  total_rounds    BIGINT NOT NULL DEFAULT 0,
  total_wagered   BIGINT NOT NULL DEFAULT 0,
  total_won       BIGINT NOT NULL DEFAULT 0,
  biggest_win     BIGINT NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Parça 3 Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.system_settings') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: public.system_settings tablosu oluşturulamadı.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'system_settings' AND column_name = 'support_telegram'
  ) THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: system_settings.support_telegram kolonu eksik.';
  END IF;
  IF to_regclass('public.game_statuses') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: public.game_statuses tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.chip_transactions') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: public.chip_transactions tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.spin_records') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: public.spin_records tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.social_game_stats') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 3 HATASI: public.social_game_stats tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 3 OK: system_settings (korundu), game_statuses, chip_transactions, spin_records, social_game_stats ve indexler hazır.';
END $$;

-- ============================================================================
-- PARÇA 4: Yatırma Siparişleri, Çekim Talepleri ve İdempotency Anahtarları
-- Bağımlılık: PARÇA 1 (public.users)
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 4 ÖNKOŞUL HATASI: Önce PARÇA 1 çalıştırılmalı (public.users eksik).';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS deposit_orders (
  id                TEXT PRIMARY KEY,
  order_code        TEXT NOT NULL UNIQUE,
  idempotency_key   TEXT NOT NULL UNIQUE,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount            INTEGER NOT NULL CHECK (amount > 0),
  currency          VARCHAR(8) NOT NULL DEFAULT 'TRY',
  note              TEXT,
  status            VARCHAR(24) NOT NULL DEFAULT 'pending_payment',
  gateway_provider  TEXT,
  checkout_url      TEXT,
  gateway_ref       TEXT,
  failure_reason    TEXT,
  credited          BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at        TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at           TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS withdrawals (
  id                   TEXT PRIMARY KEY,
  idempotency_key      TEXT NOT NULL UNIQUE,
  user_id              TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount               INTEGER NOT NULL CHECK (amount > 0),
  full_name            VARCHAR(80) NOT NULL,
  masked_iban          VARCHAR(40) NOT NULL,
  status               VARCHAR(16) NOT NULL DEFAULT 'pending',
  handled_by_seller_id TEXT,
  note                 TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key        TEXT PRIMARY KEY,
  actor_id   TEXT NOT NULL,
  action     TEXT NOT NULL,
  response   JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Parça 4 Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.deposit_orders') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 4 HATASI: public.deposit_orders tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.withdrawals') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 4 HATASI: public.withdrawals tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.idempotency_keys') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 4 HATASI: public.idempotency_keys tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 4 OK: deposit_orders, withdrawals ve idempotency_keys hazır.';
END $$;

-- ============================================================================
-- PARÇA 5: Tek Seferlik Hoş Geldin Bonusu, İtirazlar, Risk Sinyalleri ve Admin Denetim Kaydı
-- Bağımlılık: PARÇA 1 (public.users)
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('public.users') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 5 ÖNKOŞUL HATASI: Önce PARÇA 1 çalıştırılmalı (public.users eksik).';
  END IF;
END $$;

-- Atomic single-use Welcome Bonus Ledger (blocks duplicate grant per user, email, or verified phone)
CREATE TABLE IF NOT EXISTS welcome_bonus_grants (
  id                   TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  verified_email_lower VARCHAR(120) NOT NULL UNIQUE,
  verified_phone_e164  VARCHAR(20) UNIQUE,
  amount               INTEGER NOT NULL CHECK (amount > 0),
  tx_id                TEXT NOT NULL UNIQUE,
  granted_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Account restriction appeals (accessible to suspended/under_review users)
CREATE TABLE IF NOT EXISTS account_appeals (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  username      VARCHAR(24) NOT NULL,
  reason_shown  TEXT NOT NULL,
  message       TEXT NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note    TEXT,
  resolved_by   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_appeals_status ON account_appeals(status, created_at DESC);

-- Privacy-safe risk signals (hashed IP + explicit consented device ID, NO invasive fingerprinting)
CREATE TABLE IF NOT EXISTS risk_signals (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE CASCADE,
  signal_type VARCHAR(40) NOT NULL,
  severity    VARCHAR(16) NOT NULL CHECK (severity IN ('info', 'low', 'medium', 'high')),
  score_delta INTEGER NOT NULL DEFAULT 0,
  detail      TEXT NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risk_signals_user ON risk_signals(user_id, created_at DESC);

-- Admin audit log (every review, suspend, restore, ban, appeal resolution)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id           TEXT PRIMARY KEY,
  admin_id     TEXT NOT NULL,
  admin_name   VARCHAR(40) NOT NULL,
  action       VARCHAR(48) NOT NULL,
  target_id    TEXT,
  target_name  VARCHAR(60),
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs(created_at DESC);

-- Parça 5 ve Genel Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.welcome_bonus_grants') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 5 HATASI: public.welcome_bonus_grants tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.account_appeals') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 5 HATASI: public.account_appeals tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.risk_signals') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 5 HATASI: public.risk_signals tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.admin_audit_logs') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 5 HATASI: public.admin_audit_logs tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 5 OK: welcome_bonus_grants, account_appeals, risk_signals, admin_audit_logs ve indexler hazır.';
END $$;

-- =========================================================================
-- PARÇA 6: Çip Satıcı Başvuruları, Üye↔Satıcı Özel Mesajlaşma ve Şikâyetler
-- =========================================================================

CREATE TABLE IF NOT EXISTS seller_applications (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  username      VARCHAR(24) NOT NULL,
  display_name  VARCHAR(60) NOT NULL,
  description   TEXT NOT NULL,
  contact_info  VARCHAR(120) NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note    TEXT,
  reviewed_by   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_seller_apps_status ON seller_applications(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_seller_apps_user ON seller_applications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  member_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_username VARCHAR(24) NOT NULL,
  sender_role     VARCHAR(16) NOT NULL,
  recipient_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            TEXT NOT NULL,
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_recipient_unread ON chat_messages(recipient_id, read_at) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS abuse_reports (
  id                TEXT PRIMARY KEY,
  reporter_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reporter_username VARCHAR(24) NOT NULL,
  reported_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_username VARCHAR(24) NOT NULL,
  conversation_id   TEXT NOT NULL,
  message_id        TEXT,
  reason            TEXT NOT NULL,
  status            VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
  admin_note        TEXT,
  resolved_by       TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at       TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON abuse_reports(status, created_at DESC);

-- Parça 6 Bağımlılık Kontrolü
DO $$
BEGIN
  IF to_regclass('public.seller_applications') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 6 HATASI: public.seller_applications tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.chat_messages') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 6 HATASI: public.chat_messages tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.abuse_reports') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 6 HATASI: public.abuse_reports tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 6 OK: seller_applications, chat_messages, abuse_reports ve indexler hazır.';
END $$;

-- =========================================================================
-- PARÇA 7: ROYALORA VİP Otomatik Davet Ödülleri (Referral Rewards)
-- =========================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code VARCHAR(24);
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by_user_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_earned_chips INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS referral_rewards (
  id                TEXT PRIMARY KEY,
  referrer_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referrer_username VARCHAR(24) NOT NULL,
  invitee_user_id   TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  invitee_username  VARCHAR(24) NOT NULL,
  referral_code     VARCHAR(24) NOT NULL,
  amount            INTEGER NOT NULL CHECK (amount > 0),
  tx_id             TEXT NOT NULL UNIQUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_referral_rewards_referrer ON referral_rewards(referrer_user_id, created_at DESC);

DO $$
BEGIN
  IF to_regclass('public.referral_rewards') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 7 HATASI: public.referral_rewards tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 7 OK: referral_rewards tablosu ve users davet alanları hazır.';
END $$;

-- =========================================================================
-- PARÇA 8: Bildirimler, Destek Mesajları, Hata Kayıtları & Uyumluluk View'ları
-- (Mevcut hiçbir tabloyu veya veriyi silmez / değiştirmez — tamamen güvenlidir)
-- =========================================================================

CREATE TABLE IF NOT EXISTS notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE CASCADE,
  title       VARCHAR(140) NOT NULL,
  body        TEXT NOT NULL,
  category    VARCHAR(24) NOT NULL DEFAULT 'announcement' CHECK (category IN ('announcement', 'account', 'game', 'system')),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS support_messages (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  username    VARCHAR(32),
  subject     VARCHAR(140) NOT NULL,
  message     TEXT NOT NULL,
  status      VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  admin_reply TEXT,
  replied_by  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_messages_status ON support_messages(status, created_at DESC);

CREATE TABLE IF NOT EXISTS system_error_logs (
  id          TEXT PRIMARY KEY,
  level       VARCHAR(16) NOT NULL DEFAULT 'error' CHECK (level IN ('warn', 'error', 'critical')),
  source      VARCHAR(64) NOT NULL,
  message     TEXT NOT NULL,
  meta_json   JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_error_logs_created ON system_error_logs(created_at DESC);

-- Mevcut tabloları çoğaltmadan istenen isimlerle uyumlu salt-okunur VIEW'lar
CREATE OR REPLACE VIEW profiles AS
  SELECT id, username, avatar_url, phone, phone_verified, role, status,
         chips, withdrawable_balance, total_spins, total_won, biggest_win,
         referral_code, referral_count, referral_earned_chips, created_at, last_active_at
  FROM users;

CREATE OR REPLACE VIEW games AS
  SELECT game_id AS id, active, reason, updated_at
  FROM game_statuses;

CREATE OR REPLACE VIEW game_history AS
  SELECT id, user_id, game_id, game_name, bet, total_win, net_delta, created_at
  FROM spin_records;

CREATE OR REPLACE VIEW wallet_transactions AS
  SELECT id, user_id, tx_type AS type, amount, balance_after, description, created_at
  FROM chip_transactions;

CREATE OR REPLACE VIEW admin_logs AS
  SELECT id, admin_id, admin_name, action, target_user_id, note, created_at
  FROM admin_audit_logs;

CREATE OR REPLACE VIEW withdrawal_requests AS
  SELECT id, user_id, username, amount, method, status, account_info, note, created_at, updated_at
  FROM withdrawals;

DO $$
BEGIN
  IF to_regclass('public.notifications') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 8 HATASI: public.notifications tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.support_messages') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 8 HATASI: public.support_messages tablosu oluşturulamadı.';
  END IF;
  IF to_regclass('public.system_error_logs') IS NULL THEN
    RAISE EXCEPTION 'PARÇA 8 HATASI: public.system_error_logs tablosu oluşturulamadı.';
  END IF;
  RAISE NOTICE 'PARÇA 8 OK: notifications, support_messages, system_error_logs ve uyumluluk view''ları hazır.';
END $$;


