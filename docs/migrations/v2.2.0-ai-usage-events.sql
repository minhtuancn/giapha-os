-- Migration: v2.2.0-ai-usage-events
-- Created: 2026-03-30
-- Description: Add ai_usage_events table and reset_history column on subscriptions

-- ============================================================
-- 1. New table: ai_usage_events
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_usage_events (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id    UUID        REFERENCES families(id) ON DELETE SET NULL,
  model        TEXT        NOT NULL,
  tokens_used  INT         NOT NULL DEFAULT 0,
  request_type TEXT        NOT NULL CHECK (request_type IN ('chat', 'summary', 'search', 'other')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_events_user_id    ON ai_usage_events (user_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_family_id  ON ai_usage_events (family_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_created_at ON ai_usage_events (created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_type       ON ai_usage_events (request_type);

-- RLS
ALTER TABLE ai_usage_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_read_ai_usage_events"
  ON ai_usage_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
  );

CREATE POLICY "user_read_own_ai_usage_events"
  ON ai_usage_events FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "service_insert_ai_usage_events"
  ON ai_usage_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- 2. Alter subscriptions: add reset_history column
-- ============================================================
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS reset_history JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN subscriptions.reset_history IS
  'Array of {reset_by: string, reset_at: string, quota_at_reset: number}';
