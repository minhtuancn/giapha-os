-- v2.15.0_cemetery_plans.sql
-- The sign and the photo on a tomb; cemeteries with a kind, a region, a boundary and a plan of plots. Idempotent;
-- the container adds the same columns by itself when it syncs the schema.

ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'village';
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT 'north';
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS area_m2 DOUBLE PRECISION;
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS boundary JSONB NOT NULL DEFAULT '[]';
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS plot_rows INTEGER;
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS plot_columns INTEGER;
ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS taken_plots JSONB NOT NULL DEFAULT '[]';
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS tomb_faith TEXT;
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS tomb_portrait BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS plot_row INTEGER;
ALTER TABLE grave_records ADD COLUMN IF NOT EXISTS plot_column INTEGER;
