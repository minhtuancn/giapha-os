-- v2.6.0: refresh_tokens table for JWT refresh token storage
-- Date: 2026-07-15
-- Only needed when AUTH_PROVIDER=local
-- Replaces the legacy auth_sessions table with a richer refresh_tokens table
-- that tracks ip_address and user_agent for audit purposes.

CREATE TABLE IF NOT EXISTS public.refresh_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  token_hash TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
  ON public.refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash
  ON public.refresh_tokens (token_hash);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at
  ON public.refresh_tokens (expires_at);

ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;
-- Service role only — no user-facing RLS policies.

-- Migration note: if upgrading from auth_sessions, the data can be carried over:
-- INSERT INTO public.refresh_tokens (user_id, token_hash, expires_at, created_at)
-- SELECT user_id, refresh_token_hash, expires_at, created_at FROM public.auth_sessions
-- ON CONFLICT DO NOTHING;
