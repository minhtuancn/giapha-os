
-- v2.13.0_group_invite.sql
-- Group invite codes + posts.mentions
ALTER TABLE groups ADD COLUMN IF NOT EXISTS invite_code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS groups_invite_code_idx ON groups (invite_code) WHERE invite_code IS NOT NULL;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS mentions JSONB;

-- v2.13.1 posts.image_url for post media
ALTER TABLE posts ADD COLUMN IF NOT EXISTS image_url TEXT;

ALTER TABLE posts ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS post_reports (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE, reporter_id UUID NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS post_reports_unique_idx ON post_reports (post_id, reporter_id);
