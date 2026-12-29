-- v2.23.0_cemetery_drawing.sql
-- What is drawn on the map of a cemetery (paths, gates, tomb areas, tombs), the
-- way a tomb looks, and the size of a tomb someone added. Only new columns, which
-- `prisma db push` adds as well.

ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS drawing JSONB NOT NULL DEFAULT '[]';
ALTER TABLE cemetery_sites ADD COLUMN IF NOT EXISTS drawing JSONB NOT NULL DEFAULT '[]';
ALTER TABLE site_graves ADD COLUMN IF NOT EXISTS tomb JSONB NOT NULL DEFAULT '{}';
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS facing INTEGER;
