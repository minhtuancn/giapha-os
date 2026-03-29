-- v1.9.4: Sinh phan (prepared graves for living persons)
-- Add is_prepared flag to distinguish sinh phan from regular graves
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS is_prepared BOOLEAN DEFAULT false;
-- Index for filtering
CREATE INDEX IF NOT EXISTS idx_grave_records_is_prepared ON grave_records(is_prepared) WHERE is_prepared = true;
COMMENT ON COLUMN grave_records.is_prepared IS 'Sinh phan - prepared grave for living person';
