-- Add missing foreign key columns to custom_events
ALTER TABLE custom_events ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES persons(id) ON DELETE CASCADE;
ALTER TABLE custom_events ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_custom_events_person_id ON custom_events(person_id);
CREATE INDEX IF NOT EXISTS idx_custom_events_branch_id ON custom_events(branch_id);
