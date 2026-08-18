-- Add clan ancestor anniversary (giỗ tổ) columns to families
-- Default: 12th day of 1st lunar month (12 Tết), the traditional clan day.
ALTER TABLE families
  ADD COLUMN IF NOT EXISTS gio_to_lunar_month SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS gio_to_lunar_day SMALLINT NOT NULL DEFAULT 12,
  ADD COLUMN IF NOT EXISTS gio_to_name TEXT NOT NULL DEFAULT 'Giỗ tổ dòng họ';
