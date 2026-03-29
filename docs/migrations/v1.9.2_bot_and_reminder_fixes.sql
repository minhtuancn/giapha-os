-- Migration v1.9.2: Bot and Reminder Fixes
-- Adds missing tables for auth security and bot webhook support

-- (a) refresh_tokens table for secure token rotation
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);

-- (b) login_attempts table for rate limiting
CREATE TABLE IF NOT EXISTS login_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_address TEXT NOT NULL,
  attempted_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON login_attempts(ip_address, attempted_at);

-- (c) Add webhook_secret column to branch_bots for bot webhook verification
ALTER TABLE branch_bots ADD COLUMN IF NOT EXISTS webhook_secret TEXT;

-- (d) Unique constraint on reminder_logs to prevent duplicate reminders
CREATE UNIQUE INDEX IF NOT EXISTS idx_reminder_logs_unique
ON reminder_logs(branch_bot_id, subject_id, reminder_type, scheduled_date)
WHERE branch_bot_id IS NOT NULL;
