-- notification_preferences: one row per user, upserted on save
CREATE TABLE IF NOT EXISTS notification_preferences (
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

CREATE INDEX IF NOT EXISTS idx_notification_preferences_user_id
  ON notification_preferences(user_id);
