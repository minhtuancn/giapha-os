-- v2.27.0_notices_and_assistant.sql
-- Notifications told in the language of their reader, the kinds somebody does
-- not want, and what the assistant remembers. Only additions, which
-- `prisma db push` makes as well.

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS params JSONB;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS once TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_user_id_once_key ON notifications (user_id, once);
ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS muted_notices TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE TABLE IF NOT EXISTS assistant_memories (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT assistant_memories_pkey PRIMARY KEY (id),
  CONSTRAINT assistant_memories_family_id_fkey FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS assistant_memories_user_id_family_id_idx ON assistant_memories (user_id, family_id);
