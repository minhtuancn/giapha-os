-- v2.17.0_family_history.sql
-- The history belongs to the family, not to the member: entries used to vanish
-- together with a deleted member. Idempotent.

ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS family_id UUID;

UPDATE audit_log a SET family_id = p.family_id
  FROM persons p WHERE p.id = a.person_id AND a.family_id IS NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_log_family_id_fkey') THEN
    ALTER TABLE audit_log ADD CONSTRAINT audit_log_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS audit_log_family_id_changed_at_idx ON audit_log (family_id, changed_at DESC);
