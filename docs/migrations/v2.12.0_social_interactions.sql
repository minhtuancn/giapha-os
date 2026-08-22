-- v2.12.0_social_interactions.sql
-- Reactions + comments on posts; groups.slug for public share pages

ALTER TABLE groups ADD COLUMN IF NOT EXISTS slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS groups_slug_idx ON groups (slug) WHERE slug IS NOT NULL;

CREATE TABLE IF NOT EXISTS post_reactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id       UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL,
  reaction_type TEXT NOT NULL DEFAULT 'like', -- like, love, laugh, sad, prayer
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS post_reactions_unique_idx ON post_reactions (post_id, user_id);

CREATE TABLE IF NOT EXISTS post_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id  UUID NOT NULL,
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_comments_post_idx ON post_comments (post_id, created_at ASC);
-- mentions column added via ALTER on prod (see v2.13.0)
