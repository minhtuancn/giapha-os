-- v1.9.3: SaaS Overhaul

-- 1. Grave type for sinh phần
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS grave_type TEXT DEFAULT 'standard';

-- 2. Extended person fields
ALTER TABLE persons ADD COLUMN IF NOT EXISTS occupation_detail TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS company TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS "position" TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS education_level TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS school_name TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS achievements JSONB DEFAULT '[]';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS hobbies TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS last_words TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE persons ADD COLUMN IF NOT EXISTS email TEXT;

-- 3. Plan tier setting
INSERT INTO family_settings (setting_key, setting_value)
VALUES ('plan_tier', 'free') ON CONFLICT (setting_key) DO NOTHING;

-- 4. Indexes
CREATE INDEX IF NOT EXISTS idx_persons_email ON persons(email) WHERE email IS NOT NULL;

-- 5. Data cleanup
DELETE FROM persons WHERE full_name LIKE '%Playwright%' OR full_name LIKE '%E2E%';

-- 6. Privacy defaults
UPDATE persons SET privacy_level = 'public' WHERE is_deceased = true AND privacy_level = 'masked';
