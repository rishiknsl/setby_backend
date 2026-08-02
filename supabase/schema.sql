-- ─────────────────────────────────────────────────────────────────────────────
-- Full schema — run this single file against a fresh database.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE goal_type      AS ENUM ('emergency','gadget','travel','education','vehicle','custom');
CREATE TYPE goal_status    AS ENUM ('pending_payment','active','paused','completed','overdue','deleted');
CREATE TYPE emi_status     AS ENUM ('pending','completed','missed','skipped');
CREATE TYPE emi_txn_status AS ENUM ('pending','completed','failed','refunded');
CREATE TYPE admin_role     AS ENUM ('super_admin','sub_admin');

-- ─── users ────────────────────────────────────────────────────────────────────
CREATE TABLE users (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(255) NOT NULL UNIQUE,
  phone_e164      VARCHAR(20)  NOT NULL UNIQUE,
  password_hash   TEXT,
  email_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  phone_verified  BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── otp_requests ─────────────────────────────────────────────────────────────
CREATE TABLE otp_requests (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        REFERENCES users(id) ON DELETE CASCADE,
  phone_e164  VARCHAR(20) NOT NULL,
  otp_hash    TEXT        NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INT         NOT NULL DEFAULT 0,
  verified_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_otp_requests_phone   ON otp_requests(phone_e164);
CREATE INDEX idx_otp_requests_expires ON otp_requests(expires_at);

-- ─── refresh_tokens ───────────────────────────────────────────────────────────
CREATE TABLE refresh_tokens (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash          TEXT        NOT NULL UNIQUE,
  device_fingerprint  TEXT,
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ─── goals ────────────────────────────────────────────────────────────────────
CREATE TABLE goals (
  id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                VARCHAR(60)   NOT NULL,
  type                goal_type     NOT NULL,
  status              goal_status   NOT NULL DEFAULT 'active',
  target_amount_minor BIGINT        NOT NULL,
  target_currency     CHAR(3)       NOT NULL DEFAULT 'INR',
  saved_amount_minor  BIGINT        NOT NULL DEFAULT 0,
  emi_amount_minor    BIGINT        NOT NULL,
  emi_interval_days   INT           NOT NULL,
  start_date          DATE          NOT NULL,
  end_date            DATE          NOT NULL,
  duration_days       INT           NOT NULL,
  pause_reason        TEXT,
  paused_at           TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  deleted_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_goals_user     ON goals(user_id);
CREATE INDEX idx_goals_status   ON goals(status);
CREATE INDEX idx_goals_end_date ON goals(end_date);

-- ─── emi_schedule ─────────────────────────────────────────────────────────────
CREATE TABLE emi_schedule (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id      UUID        NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  due_date     DATE        NOT NULL,
  amount_minor BIGINT      NOT NULL,
  status       emi_status  NOT NULL DEFAULT 'pending',
  marked_at    TIMESTAMPTZ,
  marked_via   VARCHAR(20),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_emi_goal     ON emi_schedule(goal_id);
CREATE INDEX idx_emi_user     ON emi_schedule(user_id);
CREATE INDEX idx_emi_due_date ON emi_schedule(due_date);
CREATE INDEX idx_emi_status   ON emi_schedule(status);

-- ─── emi_transactions ─────────────────────────────────────────────────────────
-- One row per actual EMI payment event (manual now, payment-gateway reference later).
CREATE TABLE emi_transactions (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id         UUID           NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  emi_schedule_id UUID           REFERENCES emi_schedule(id) ON DELETE SET NULL,
  user_id         UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_minor    BIGINT         NOT NULL,
  currency        CHAR(3)        NOT NULL DEFAULT 'INR',
  status          emi_txn_status NOT NULL DEFAULT 'completed',
  payment_method  VARCHAR(50),
  payment_ref     TEXT,
  paid_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_emi_txn_goal ON emi_transactions(goal_id);
CREATE INDEX idx_emi_txn_user ON emi_transactions(user_id);
CREATE INDEX idx_emi_txn_paid ON emi_transactions(paid_at DESC);

-- ─── notifications ────────────────────────────────────────────────────────────
CREATE TABLE notifications (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        REFERENCES users(id),
  goal_id         UUID        REFERENCES goals(id),
  type            VARCHAR(20) NOT NULL,
  template        VARCHAR(50) NOT NULL,
  provider        VARCHAR(20) NOT NULL,
  provider_msg_id TEXT,
  status          VARCHAR(10) NOT NULL DEFAULT 'pending',
  error           TEXT,
  sent_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user         ON notifications(user_id);
CREATE INDEX idx_notifications_provider_msg ON notifications(provider_msg_id);

-- ─── notification_preferences ─────────────────────────────────────────────────
CREATE TABLE notification_preferences (
  user_id              UUID        PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_enabled        BOOLEAN     NOT NULL DEFAULT TRUE,
  push_enabled         BOOLEAN     NOT NULL DEFAULT TRUE,
  email_emi_reminder   BOOLEAN     NOT NULL DEFAULT TRUE,
  email_emi_missed     BOOLEAN     NOT NULL DEFAULT TRUE,
  email_goal_completed BOOLEAN     NOT NULL DEFAULT TRUE,
  push_emi_reminder    BOOLEAN     NOT NULL DEFAULT TRUE,
  push_emi_missed      BOOLEAN     NOT NULL DEFAULT TRUE,
  push_goal_completed  BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notification_preferences_user_id ON notification_preferences(user_id);

-- ─── audit_logs ───────────────────────────────────────────────────────────────
CREATE TABLE audit_logs (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID         REFERENCES users(id),
  actor_display VARCHAR(100) NOT NULL,
  action        VARCHAR(50)  NOT NULL,
  target_type   VARCHAR(20)  NOT NULL,
  target_id     UUID,
  goal_id       UUID         REFERENCES goals(id),
  metadata      JSONB,
  ip_hash       TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_user    ON audit_logs(user_id);
CREATE INDEX idx_audit_action  ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ─── idempotency_keys ─────────────────────────────────────────────────────────
CREATE TABLE idempotency_keys (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID         NOT NULL,
  endpoint    VARCHAR(100) NOT NULL,
  key         UUID         NOT NULL,
  response    JSONB        NOT NULL,
  status_code INT          NOT NULL,
  expires_at  TIMESTAMPTZ  NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, endpoint, key)
);
CREATE INDEX idx_idempotency_expires ON idempotency_keys(expires_at);

-- ─── admins ───────────────────────────────────────────────────────────────────
CREATE TABLE admins (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  role          admin_role  NOT NULL DEFAULT 'sub_admin',
  created_by    UUID        REFERENCES admins(id) ON DELETE SET NULL,
  is_active     BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_admins_email ON admins(email);

-- ─── cms_pages ────────────────────────────────────────────────────────────────
CREATE TABLE cms_pages (
  slug        VARCHAR(100) PRIMARY KEY,
  title       VARCHAR(255) NOT NULL,
  content     TEXT         NOT NULL DEFAULT '',
  updated_by  UUID         REFERENCES admins(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO cms_pages (slug, title, content) VALUES
  ('privacy-policy', 'Privacy Policy', 'Privacy Policy content goes here.'),
  ('about-us',       'About Us',       'About SetBy content goes here.')
ON CONFLICT (slug) DO NOTHING;

-- ─── faqs ─────────────────────────────────────────────────────────────────────
CREATE TABLE faqs (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  question    TEXT        NOT NULL,
  answer      TEXT        NOT NULL,
  sort_order  INT         NOT NULL DEFAULT 0,
  is_active   BOOLEAN     NOT NULL DEFAULT TRUE,
  created_by  UUID        REFERENCES admins(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_faqs_sort ON faqs(sort_order, created_at);

-- ─── payment_orders ───────────────────────────────────────────────────────────
-- One per checkout attempt, created before the user pays.
CREATE TABLE payment_orders (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal_id             UUID REFERENCES goals(id) ON DELETE SET NULL,
  emi_id              UUID,                                      -- references emi_schedule(id), nullable
  razorpay_order_id   VARCHAR(255) UNIQUE NOT NULL,
  amount_minor        INTEGER NOT NULL CHECK (amount_minor > 0),  -- in paise
  currency            VARCHAR(3) NOT NULL DEFAULT 'INR',
  status              VARCHAR(50) NOT NULL DEFAULT 'created'
                        CHECK (status IN ('created', 'paid', 'failed', 'expired')),
  notes               JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payment_orders_user_id ON payment_orders(user_id);
CREATE INDEX idx_payment_orders_goal_id ON payment_orders(goal_id);

-- ─── payments ─────────────────────────────────────────────────────────────────
-- One per successful capture.
CREATE TABLE payments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id              UUID NOT NULL REFERENCES payment_orders(id) ON DELETE CASCADE,
  razorpay_payment_id   VARCHAR(255) UNIQUE NOT NULL,
  razorpay_order_id     VARCHAR(255) NOT NULL,
  razorpay_signature    VARCHAR(512) NOT NULL,
  amount_minor          INTEGER NOT NULL CHECK (amount_minor > 0),
  currency              VARCHAR(3) NOT NULL DEFAULT 'INR',
  status                VARCHAR(50) NOT NULL DEFAULT 'captured'
                          CHECK (status IN ('captured', 'refunded', 'failed')),
  method                VARCHAR(50),   -- card, upi, netbanking, wallet, etc.
  email                 VARCHAR(255),
  contact               VARCHAR(20),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_payments_user_id  ON payments(user_id);
CREATE INDEX idx_payments_order_id ON payments(order_id);

-- ─── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at          BEFORE UPDATE ON users          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_goals_updated_at          BEFORE UPDATE ON goals          FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_admins_updated_at         BEFORE UPDATE ON admins         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_faqs_updated_at           BEFORE UPDATE ON faqs           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payment_orders_updated_at BEFORE UPDATE ON payment_orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_payments_updated_at       BEFORE UPDATE ON payments       FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Analytics SQL functions ──────────────────────────────────────────────────

-- Monthly user signups (last 12 months)
CREATE OR REPLACE FUNCTION get_user_growth()
RETURNS TABLE(month TEXT, count BIGINT)
LANGUAGE sql STABLE AS $$
  SELECT
    TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') AS month,
    COUNT(*) AS count
  FROM users
  WHERE created_at >= NOW() - INTERVAL '12 months'
  GROUP BY 1
  ORDER BY 1;
$$;

-- Goal type distribution
CREATE OR REPLACE FUNCTION get_goal_type_distribution()
RETURNS TABLE(type TEXT, count BIGINT)
LANGUAGE sql STABLE AS $$
  SELECT type::TEXT, COUNT(*) AS count
  FROM goals
  WHERE deleted_at IS NULL
  GROUP BY type
  ORDER BY count DESC;
$$;

-- Monthly EMI completed/missed (last 12 months)
CREATE OR REPLACE FUNCTION get_emi_monthly_stats()
RETURNS TABLE(month TEXT, completed BIGINT, missed BIGINT)
LANGUAGE sql STABLE AS $$
  SELECT
    TO_CHAR(DATE_TRUNC('month', due_date), 'YYYY-MM') AS month,
    COUNT(*) FILTER (WHERE status = 'completed') AS completed,
    COUNT(*) FILTER (WHERE status = 'missed')    AS missed
  FROM emi_schedule
  WHERE due_date >= NOW() - INTERVAL '12 months'
  GROUP BY 1
  ORDER BY 1;
$$;

-- Total savings across all active/completed goals
CREATE OR REPLACE FUNCTION get_total_savings()
RETURNS BIGINT
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(saved_amount_minor), 0)::BIGINT
  FROM goals
  WHERE deleted_at IS NULL;
$$;
