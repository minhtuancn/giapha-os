-- v2.25.0_event_replies.sql
-- Posts kept at the top of the feed, and who comes to a day of the family. Only
-- additions, which `prisma db push` makes as well.

ALTER TABLE posts ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS event_replies (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL,
  user_id UUID NOT NULL,
  subject TEXT NOT NULL,
  occurs_on DATE NOT NULL,
  is_coming BOOLEAN NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT event_replies_pkey PRIMARY KEY (id),
  CONSTRAINT event_replies_family_id_fkey FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS event_replies_family_id_subject_occurs_on_user_id_key ON event_replies (family_id, subject, occurs_on, user_id);
