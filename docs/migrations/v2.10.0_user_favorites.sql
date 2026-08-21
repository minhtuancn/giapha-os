-- v2.10.0_user_favorites.sql
-- User favorites (quick access) — M2 dashboard upgrade
CREATE TABLE IF NOT EXISTS user_favorites (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  label       TEXT NOT NULL,
  href        TEXT NOT NULL,
  icon        TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_favorites_user_type_entity_uniq
  ON user_favorites (user_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS user_favorites_user_sort_idx
  ON user_favorites (user_id, sort_order);
