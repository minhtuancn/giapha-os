-- v1.8.2: Login attempts table for persistent rate limiting
-- Tracks failed login attempts per IP to prevent brute-force attacks
-- across serverless cold starts.

CREATE TABLE IF NOT EXISTS public.login_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_address TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_time
  ON public.login_attempts (ip_address, attempted_at DESC);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- Only service role can access this table (no user-facing access)
-- No RLS policies = deny all for anon/authenticated roles

-- Auto-cleanup: delete entries older than 1 hour to prevent table bloat.
-- Run via pg_cron or application-level cleanup.
-- Example pg_cron (if available):
--   SELECT cron.schedule('cleanup-login-attempts', '0 * * * *',
--     $$DELETE FROM public.login_attempts WHERE attempted_at < NOW() - INTERVAL '1 hour'$$);
