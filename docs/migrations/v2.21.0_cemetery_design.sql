-- v2.21.0_cemetery_design.sql
-- How a family tomb area is laid out (size, direction, altar, fence, floor) and
-- how each tomb differs from its ready-made design; the hour of birth, which a
-- Tử Vi chart needs. Only new columns, which `prisma db push` adds as well.

ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS design JSONB NOT NULL DEFAULT '{}';
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS tomb_options JSONB NOT NULL DEFAULT '{}';
ALTER TABLE persons ADD COLUMN IF NOT EXISTS birth_hour SMALLINT;
