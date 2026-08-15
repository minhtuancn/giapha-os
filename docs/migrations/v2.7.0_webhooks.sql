-- Migration v2.7.0 — Webhooks subsystem
-- Adds webhooks + webhook_deliveries tables for per-family HTTP callbacks.
-- Per-family scoping: webhooks cascade-delete with family.

BEGIN;

-- ============================================================================
-- webhooks: subscription per family
-- ============================================================================
CREATE TABLE IF NOT EXISTS webhooks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id       UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  url             TEXT NOT NULL,
  secret_hash     TEXT NOT NULL, -- HMAC-SHA256 hex of webhook secret
  events          TEXT[] NOT NULL DEFAULT '{}', -- event types subscribed to
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  description     TEXT NOT NULL DEFAULT '',
  created_by      UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhooks_family ON webhooks(family_id);
CREATE INDEX IF NOT EXISTS idx_webhooks_family_active ON webhooks(family_id, is_active);

-- ============================================================================
-- webhook_deliveries: per-attempt log (for retry, audit, debugging)
-- ============================================================================
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id       UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event_type       TEXT NOT NULL,
  payload          JSONB NOT NULL,
  response_status  INTEGER,
  response_body    TEXT,
  error_message    TEXT,
  duration_ms      INTEGER,
  attempt_count    INTEGER NOT NULL DEFAULT 1,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook ON webhook_deliveries(webhook_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_created ON webhook_deliveries(created_at);

-- ============================================================================
-- updated_at trigger for webhooks
-- ============================================================================
CREATE OR REPLACE FUNCTION trg_set_updated_at_webhooks()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS webhooks_set_updated_at ON webhooks;
CREATE TRIGGER webhooks_set_updated_at
BEFORE UPDATE ON webhooks
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at_webhooks();

COMMIT;
