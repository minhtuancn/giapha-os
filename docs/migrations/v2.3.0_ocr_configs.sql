-- v2.3.0_ocr_configs.sql
CREATE TABLE IF NOT EXISTS ocr_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL UNIQUE REFERENCES families(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  api_key_encrypted TEXT,
  api_key_hint TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ocr_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ocr_configs_select" ON ocr_configs;
CREATE POLICY "ocr_configs_select" ON ocr_configs
  FOR SELECT USING (
    family_id IN (SELECT public.get_my_family_ids())
  );

DROP POLICY IF EXISTS "ocr_configs_write" ON ocr_configs;
CREATE POLICY "ocr_configs_write" ON ocr_configs
  FOR ALL USING (
    family_id IN (SELECT public.get_my_admin_family_ids())
  ) WITH CHECK (
    family_id IN (SELECT public.get_my_admin_family_ids())
  );
