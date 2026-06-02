-- v2.5.0-api-keys.sql
CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL DEFAULT '',
  key_prefix VARCHAR(8) NOT NULL,         -- First 8 chars of key (for display)
  key_hash TEXT NOT NULL,                  -- SHA-256 hash of the full key
  permissions TEXT[] DEFAULT '{}',         -- e.g. {'read', 'write', 'admin'}
  quota_limit INTEGER DEFAULT 1000,       -- Max requests per period
  quota_used INTEGER DEFAULT 0,
  quota_period VARCHAR(20) DEFAULT 'day', -- 'day' | 'month'
  quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '1 day',
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_family ON api_keys(family_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON api_keys(key_hash);
