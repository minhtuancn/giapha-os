-- v2.14.0_tomb_styles.sql
-- How a grave looks in 3D and who rests beside in a tomb for two. Idempotent;
-- the container adds the same columns by itself when it syncs the schema.

ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS tomb_style TEXT;
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS partner_person_id UUID;
DO $$ BEGIN
  ALTER TABLE grave_records ADD CONSTRAINT grave_records_partner_person_id_fkey
    FOREIGN KEY (partner_person_id) REFERENCES persons(id) ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
