-- ─────────────────────────────────────────────────────────────────────────────
-- Initial schema — baseline state before any migrations are applied.
-- To reach the current state, run all files in supabase/migrations/ in order.
-- ─────────────────────────────────────────────────────────────────────────────

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE goal_type     AS ENUM ('emergency','gadget','travel','education','vehicle','custom');
CREATE TYPE goal_status   AS ENUM ('active','paused','completed','overdue','deleted');
CREATE TYPE emi_frequency AS ENUM ('monthly','weekly','one_time');
CREATE TYPE emi_status    AS ENUM ('pending','completed','missed','skipped');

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
  emi_frequency       emi_frequency NOT NULL,
  emi_days            INTEGER[]     NOT NULL DEFAULT '{}',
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

-- ─── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_goals_updated_at BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
