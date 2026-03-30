-- docs/migrations/v2.0.0-multi-family.sql
-- Multi-Family Foundation Migration
-- Run on Supabase SQL Editor or via migration tool

-- ── 1. Extend families table ─────────────────────────────────────────────────

-- Add slug: nullable first, generate for existing rows, then set NOT NULL
ALTER TABLE families ADD COLUMN IF NOT EXISTS slug TEXT;
-- NOTE: regexp_replace strips characters outside [a-zA-Z0-9] — this includes
-- Vietnamese diacritics (e.g. "Nguyễn" → "nguyn"). The app-layer slugify
-- preserves diacritics and lets users rename slugs in the setup wizard;
-- this SQL backfill is only for rows that predate the multi-family migration.
UPDATE families
SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))
        || '-' || substr(id::text, 1, 8)
WHERE slug IS NULL;
ALTER TABLE families ALTER COLUMN slug SET NOT NULL;
-- Use CREATE UNIQUE INDEX so re-running this migration is idempotent
-- (ALTER TABLE ADD CONSTRAINT errors if the constraint already exists)
CREATE UNIQUE INDEX IF NOT EXISTS families_slug_unique ON families(slug);

-- Lifecycle status
ALTER TABLE families ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'archived', 'deleted'));
ALTER TABLE families ADD COLUMN IF NOT EXISTS archived_at  TIMESTAMPTZ;
ALTER TABLE families ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ;

-- Community template flag + clone tracking
ALTER TABLE families ADD COLUMN IF NOT EXISTS is_template  BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE families ADD COLUMN IF NOT EXISTS cloned_from  UUID REFERENCES families(id);

-- Index to efficiently find clones of a template family
CREATE INDEX IF NOT EXISTS families_cloned_from_idx ON families(cloned_from) WHERE cloned_from IS NOT NULL;

-- Per-family member limit override (NULL = use plan default)
ALTER TABLE families ADD COLUMN IF NOT EXISTS max_members  INT CHECK (max_members > 0);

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

-- Helper: returns family IDs the current user belongs to (avoids recursive RLS)
-- SECURITY DEFINER bypasses RLS on the inner scan, preventing the infinite
-- recursion that occurs when a policy on family_members queries family_members.
CREATE OR REPLACE FUNCTION public.get_my_family_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT family_id FROM family_members WHERE user_id = auth.uid()
$$;

-- Helper: returns family IDs where current user is owner or admin
CREATE OR REPLACE FUNCTION public.get_my_admin_family_ids()
RETURNS SETOF UUID LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT family_id FROM family_members
  WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
$$;

ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "family_members_select" ON family_members;
CREATE POLICY "family_members_select" ON family_members
  FOR SELECT USING (
    family_id IN (SELECT public.get_my_family_ids())
  );

DROP POLICY IF EXISTS "family_members_insert" ON family_members;
CREATE POLICY "family_members_insert" ON family_members
  FOR INSERT WITH CHECK (
    family_id IN (SELECT public.get_my_admin_family_ids())
  );

DROP POLICY IF EXISTS "family_members_delete" ON family_members;
CREATE POLICY "family_members_delete" ON family_members
  FOR DELETE USING (
    family_id IN (SELECT public.get_my_admin_family_ids())
  );

-- Required for role changes (e.g. owner promoting editor to admin)
DROP POLICY IF EXISTS "family_members_update" ON family_members;
CREATE POLICY "family_members_update" ON family_members
  FOR UPDATE USING (
    family_id IN (SELECT public.get_my_admin_family_ids())
  );

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Only service role (server-side) can read/write system_settings
-- App reads via API route with SUPABASE_SERVICE_ROLE_KEY
DROP POLICY IF EXISTS "system_settings_service_only" ON system_settings;
CREATE POLICY "system_settings_service_only" ON system_settings
  FOR ALL USING (false);
