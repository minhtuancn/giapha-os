-- v2.28.0_visits.sql
-- Which flowers were laid at a grave, and letters to those who have died.
-- Only additions, which `prisma db push` makes as well.

ALTER TABLE grave_tributes ADD COLUMN IF NOT EXISTS offering TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS person_letters (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL,
  user_id UUID NOT NULL,
  body TEXT NOT NULL,
  shared BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT person_letters_pkey PRIMARY KEY (id),
  CONSTRAINT person_letters_person_id_fkey FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT person_letters_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS person_letters_person_id_idx ON person_letters (person_id);
CREATE INDEX IF NOT EXISTS person_letters_user_id_idx ON person_letters (user_id);
