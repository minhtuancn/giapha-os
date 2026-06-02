#!/bin/bash
# Seed kinship terms vào database PostgreSQL
# Usage: ./scripts/seed-kinship-terms.sh
set -e

DB_URL="${DATABASE_URL:-postgresql://giapha:change_this_strong_password@localhost:9876/giapha_os}"

echo "Seeding kinship terms..."

psql "$DB_URL" << 'SQL'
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

INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('nam', 'father', 'Ba',  'Ba',  'Ba (miền Nam)'),
  ('nam', 'mother', 'Má',  'Má',  'Má (miền Nam)')
ON CONFLICT (region, term_key) DO NOTHING;

INSERT INTO kinship_terms (region, term_key, male_term, female_term, description) VALUES
  ('trung', 'father', 'Ba',  'Ba',  'Ba (miền Trung)'),
  ('trung', 'mother', 'Mạ',  'Mạ',  'Mạ (miền Trung)')
ON CONFLICT (region, term_key) DO NOTHING;

SELECT 'Seeded ' || count(*) || ' kinship terms' FROM kinship_terms;
SQL
