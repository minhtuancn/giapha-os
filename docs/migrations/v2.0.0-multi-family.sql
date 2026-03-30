-- docs/migrations/v2.0.0-multi-family.sql
-- Multi-Family Foundation Migration
-- Run on Supabase SQL Editor or via migration tool

-- ── 1. Extend families table ─────────────────────────────────────────────────

-- Add slug: nullable first, generate for existing rows, then set NOT NULL
ALTER TABLE families ADD COLUMN IF NOT EXISTS slug TEXT;
UPDATE families
SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))
        || '-' || substr(id::text, 1, 8)
WHERE slug IS NULL;
ALTER TABLE families ALTER COLUMN slug SET NOT NULL;
ALTER TABLE families ADD CONSTRAINT families_slug_unique UNIQUE (slug);

-- Lifecycle status
ALTER TABLE families ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived', 'deleted'));
ALTER TABLE families ADD COLUMN IF NOT EXISTS archived_at  TIMESTAMPTZ;
ALTER TABLE families ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ;

-- Community template flag + clone tracking
ALTER TABLE families ADD COLUMN IF NOT EXISTS is_template  BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE families ADD COLUMN IF NOT EXISTS cloned_from  UUID REFERENCES families(id);

-- Per-family member limit override (NULL = use plan default)
ALTER TABLE families ADD COLUMN IF NOT EXISTS max_members  INT;

-- ── 2. family_members table ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS family_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'member')),
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  invited_by  UUID REFERENCES profiles(id),
  UNIQUE (family_id, user_id)
);

CREATE INDEX IF NOT EXISTS family_members_user_idx ON family_members(user_id);
CREATE INDEX IF NOT EXISTS family_members_family_idx ON family_members(family_id);

-- Seed: make existing families.created_by the owner
INSERT INTO family_members (family_id, user_id, role)
SELECT id, created_by, 'owner'
FROM families
WHERE created_by IS NOT NULL
ON CONFLICT (family_id, user_id) DO NOTHING;

-- ── 3. system_settings table ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS system_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO system_settings (key, value) VALUES
  ('free_plan_max_families',       '{"count": 2}'),
  ('pro_plan_max_families',        '{"count": 5}'),
  ('enterprise_plan_max_families', '{"count": null}')
ON CONFLICT (key) DO NOTHING;

-- ── 4. RLS Policies ──────────────────────────────────────────────────────────

ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

-- Users can see memberships in families they belong to
CREATE POLICY "family_members_select" ON family_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR family_id IN (
      SELECT family_id FROM family_members WHERE user_id = auth.uid()
    )
  );

-- Only owner/admin can insert new members (enforced in app layer too)
CREATE POLICY "family_members_insert" ON family_members
  FOR INSERT WITH CHECK (
    family_id IN (
      SELECT family_id FROM family_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

-- Only owner/admin can delete members
CREATE POLICY "family_members_delete" ON family_members
  FOR DELETE USING (
    family_id IN (
      SELECT family_id FROM family_members
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
  );

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Only service role (server-side) can read/write system_settings
-- App reads via API route with SUPABASE_SERVICE_ROLE_KEY
CREATE POLICY "system_settings_service_only" ON system_settings
  FOR ALL USING (false);
