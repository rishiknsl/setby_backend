-- Migration: replace emi_frequency enum + emi_days array with emi_interval_days
--
-- Before: goals had `emi_frequency emi_frequency` (enum: monthly/weekly/one_time)
--         and `emi_days INTEGER[]` (specific day numbers within the period).
-- After:  a single `emi_interval_days INT` stores the number of days between
--         each EMI payment, making the schedule fully dynamic.

BEGIN;

-- 1. Add new column with a temporary default so existing rows satisfy NOT NULL.
--    The default (30 days) is dropped immediately after; it only exists to cover
--    any rows already in the table during the migration.
ALTER TABLE goals
  ADD COLUMN emi_interval_days INT NOT NULL DEFAULT 30;

ALTER TABLE goals
  ALTER COLUMN emi_interval_days DROP DEFAULT;

-- 2. Drop the old columns.
ALTER TABLE goals
  DROP COLUMN emi_frequency,
  DROP COLUMN emi_days;

-- 3. Drop the now-unused enum type.
--    CASCADE drops any remaining dependency (e.g. a leftover check constraint).
DROP TYPE IF EXISTS emi_frequency CASCADE;

COMMIT;
