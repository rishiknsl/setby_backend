-- Migration: payment-first goal activation + EMI transaction ledger
--
-- Changes:
--   1. Add `pending_payment` to goal_status enum — a goal starts here and
--      moves to `active` only after the first EMI payment is confirmed.
--   2. Create `emi_txn_status` enum and `emi_transactions` table to record
--      every actual payment (manual now, payment-gateway reference later).

BEGIN;

-- 1. Extend goal_status enum with pending_payment (insert before 'active')
ALTER TYPE goal_status ADD VALUE IF NOT EXISTS 'pending_payment' BEFORE 'active';

-- 2. New enum for transaction status
CREATE TYPE emi_txn_status AS ENUM ('pending', 'completed', 'failed', 'refunded');

-- 3. Transaction ledger — one row per actual payment event
CREATE TABLE emi_transactions (
  id              UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id         UUID           NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  emi_schedule_id UUID           REFERENCES emi_schedule(id) ON DELETE SET NULL,
  user_id         UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_minor    BIGINT         NOT NULL,
  currency        CHAR(3)        NOT NULL DEFAULT 'INR',
  status          emi_txn_status NOT NULL DEFAULT 'completed',
  payment_method  VARCHAR(50),   -- 'upi', 'card', 'netbanking', … (populated by gateway later)
  payment_ref     TEXT,          -- gateway transaction / order ID (populated by gateway later)
  paid_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emi_txn_goal   ON emi_transactions(goal_id);
CREATE INDEX idx_emi_txn_user   ON emi_transactions(user_id);
CREATE INDEX idx_emi_txn_paid   ON emi_transactions(paid_at DESC);

COMMIT;
