-- v1.8.3: Add lunar date fields to persons table
-- Allows storing lunar (âm lịch) birth and death dates separately
-- from solar (dương lịch) dates. Essential for Vietnamese genealogy
-- where death anniversaries (ngày giỗ) are tracked by lunar calendar.

ALTER TABLE public.persons
  ADD COLUMN IF NOT EXISTS lunar_birth_month SMALLINT CHECK (lunar_birth_month BETWEEN 1 AND 12),
  ADD COLUMN IF NOT EXISTS lunar_birth_day SMALLINT CHECK (lunar_birth_day BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS lunar_death_month SMALLINT CHECK (lunar_death_month BETWEEN 1 AND 12),
  ADD COLUMN IF NOT EXISTS lunar_death_day SMALLINT CHECK (lunar_death_day BETWEEN 1 AND 30);

COMMENT ON COLUMN public.persons.lunar_birth_month IS 'Tháng sinh âm lịch (1-12)';
COMMENT ON COLUMN public.persons.lunar_birth_day IS 'Ngày sinh âm lịch (1-30)';
COMMENT ON COLUMN public.persons.lunar_death_month IS 'Tháng mất âm lịch / tháng giỗ (1-12)';
COMMENT ON COLUMN public.persons.lunar_death_day IS 'Ngày mất âm lịch / ngày giỗ (1-30)';
