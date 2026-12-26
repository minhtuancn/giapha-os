-- v2.9.0_schema_alignment.sql
-- Brings the database in line with the columns and tables the app uses.
-- Several of these were created by earlier SQL migrations but were missing from
-- schema.prisma, so `prisma db push --accept-data-loss` on every container
-- start dropped them again. All statements are additive and idempotent.

ALTER TABLE families
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS gio_to_lunar_month SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS gio_to_lunar_day SMALLINT NOT NULL DEFAULT 12,
  ADD COLUMN IF NOT EXISTS gio_to_name TEXT NOT NULL DEFAULT 'Giỗ tổ dòng họ';

-- Display name of the account, used when no person is linked to it.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS full_name TEXT;

ALTER TABLE branch_bots ADD COLUMN IF NOT EXISTS webhook_secret TEXT;
ALTER TABLE notification_tokens ADD COLUMN IF NOT EXISTS device_os_version TEXT;

-- Private share link, one per family. It used to be a single deployment-wide
-- setting that exposed the members of every family.
CREATE TABLE IF NOT EXISTS family_public_profiles (
  family_id UUID PRIMARY KEY REFERENCES families(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  region TEXT,
  founder_name TEXT,
  founding_year INTEGER,
  avatar_url TEXT,
  banner_color TEXT DEFAULT '#3b82f6',
  is_listed_public BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE family_public_profiles
  ADD COLUMN IF NOT EXISTS share_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS share_token TEXT;
CREATE INDEX IF NOT EXISTS family_public_profiles_share_token_idx
  ON family_public_profiles (share_token);

CREATE TABLE IF NOT EXISTS api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL DEFAULT '',
  key_prefix VARCHAR(8) NOT NULL,
  key_hash TEXT NOT NULL,
  permissions TEXT[] DEFAULT '{}',
  quota_limit INTEGER NOT NULL DEFAULT 1000,
  quota_used INTEGER NOT NULL DEFAULT 0,
  quota_period VARCHAR(20) NOT NULL DEFAULT 'day',
  quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS api_keys_family_id_idx ON api_keys (family_id);
CREATE INDEX IF NOT EXISTS api_keys_key_hash_idx ON api_keys (key_hash);

-- The family an invitation admits to. Branch-less invitations had none, so
-- accepting one never added the user to a family.
ALTER TABLE invitations
  ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES families(id) ON DELETE CASCADE;
UPDATE invitations i SET family_id = b.family_id
  FROM branches b WHERE i.branch_id = b.id AND i.family_id IS NULL;

ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS default_generation_from INTEGER;

-- The family an event belongs to. Events without a person or branch had no
-- owner, so nobody could see them. Leftovers go to the only family, if there
-- is just one.
ALTER TABLE custom_events
  ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES families(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS custom_events_family_id_idx ON custom_events (family_id);
UPDATE custom_events e SET family_id = COALESCE(
    (SELECT family_id FROM persons WHERE id = e.person_id),
    (SELECT family_id FROM branches WHERE id = e.branch_id),
    (SELECT id FROM families WHERE (SELECT count(*) FROM families) = 1))
  WHERE family_id IS NULL;
