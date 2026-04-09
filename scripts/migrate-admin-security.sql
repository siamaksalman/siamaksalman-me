-- Admin Security Migration
-- Adds setup_locked, recovery_question, recovery_answer_hash to admin_users

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS setup_locked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recovery_question TEXT,
  ADD COLUMN IF NOT EXISTS recovery_answer_hash TEXT;
