-- v2.2.0-kinship-terms.sql
-- Migration: Add kinship_terms table and region columns

-- 1. kinship_terms table
CREATE TABLE IF NOT EXISTS kinship_terms (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  region      TEXT        NOT NULL CHECK (region IN ('bac', 'trung', 'nam', 'default')),
  term_key    TEXT        NOT NULL,
  male_term   TEXT        NOT NULL,
  female_term TEXT        NOT NULL,
  description TEXT,
  example     TEXT,
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (region, term_key)
);

-- 2. Add kinship_region to user_preferences
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS kinship_region TEXT DEFAULT NULL
    CHECK (kinship_region IN ('bac', 'trung', 'nam') OR kinship_region IS NULL);

-- 3. Add kinship_region to families
ALTER TABLE families
  ADD COLUMN IF NOT EXISTS kinship_region TEXT NOT NULL DEFAULT 'bac'
    CHECK (kinship_region IN ('bac', 'trung', 'nam'));

-- 4. Enable RLS
ALTER TABLE kinship_terms ENABLE ROW LEVEL SECURITY;

-- Admins can manage all terms
CREATE POLICY "Admin manages kinship_terms"
  ON kinship_terms FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Anyone authenticated can read
CREATE POLICY "Authenticated can read kinship_terms"
  ON kinship_terms FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- 5. Default seed data (region = 'default') — Bắc fallback
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('default', 'father',                 'Bố',        'Bố',        'Bố (miền Bắc)'),
  ('default', 'mother',                 'Mẹ',        'Mẹ',        'Mẹ (miền Bắc)'),
  ('default', 'paternal_grandfather',   'Ông nội',   'Ông nội',   'Ông nội'),
  ('default', 'paternal_grandmother',   'Bà nội',    'Bà nội',    'Bà nội'),
  ('default', 'maternal_grandfather',   'Ông ngoại', 'Ông ngoại', 'Ông ngoại'),
  ('default', 'maternal_grandmother',   'Bà ngoại',  'Bà ngoại',  'Bà ngoại'),
  ('default', 'son',                    'Con trai',  'Con trai',  'Con trai'),
  ('default', 'daughter',               'Con gái',   'Con gái',   'Con gái'),
  ('default', 'grandson',               'Cháu trai', 'Cháu trai', 'Cháu trai'),
  ('default', 'granddaughter',          'Cháu gái',  'Cháu gái',  'Cháu gái'),
  ('default', 'elder_brother',          'Anh',       'Anh',       'Anh'),
  ('default', 'elder_sister',           'Chị',       'Chị',       'Chị'),
  ('default', 'younger_sibling_male',   'Em trai',   'Em trai',   'Em trai'),
  ('default', 'younger_sibling_female', 'Em gái',    'Em gái',    'Em gái'),
  ('default', 'paternal_uncle_senior',  'Bác',       'Bác',       'Anh/Chị lớn của bố'),
  ('default', 'paternal_uncle_junior',  'Chú',       'Chú',       'Em trai của bố'),
  ('default', 'paternal_aunt',          'Cô',        'Cô',        'Em gái của bố'),
  ('default', 'maternal_uncle',         'Cậu',       'Cậu',       'Anh/Em trai của mẹ'),
  ('default', 'maternal_aunt',          'Dì',        'Dì',        'Chị/Em gái của mẹ'),
  ('default', 'nephew',                 'Cháu trai', 'Cháu trai', 'Cháu trai'),
  ('default', 'niece',                  'Cháu gái',  'Cháu gái',  'Cháu gái')
ON CONFLICT (region, term_key) DO NOTHING;

-- 6. Nam region overrides
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('nam', 'father', 'Ba',  'Ba',  'Ba (miền Nam)'),
  ('nam', 'mother', 'Má',  'Má',  'Má (miền Nam)')
ON CONFLICT (region, term_key) DO NOTHING;

-- 7. Trung region overrides
INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('trung', 'father', 'Ba',  'Ba',  'Ba (miền Trung)'),
  ('trung', 'mother', 'Mạ',  'Mạ',  'Mạ (miền Trung)')
ON CONFLICT (region, term_key) DO NOTHING;
