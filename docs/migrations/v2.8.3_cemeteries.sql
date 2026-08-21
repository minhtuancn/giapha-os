-- v2.8.3_cemeteries.sql
-- Nghĩa trang: tên, địa chỉ, GPS, hình ảnh, thông tin quản lý

CREATE TABLE IF NOT EXISTS public.cemeteries (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id     uuid REFERENCES public.families(id) ON DELETE CASCADE,
  name          text NOT NULL,
  address       text DEFAULT '',
  gps_lat       float8,
  gps_lng       float8,
  image_url     text DEFAULT '',
  manager_name  text DEFAULT '',
  manager_phone text DEFAULT '',
  description   text DEFAULT '',
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cemeteries_family ON public.cemeteries (family_id);

ALTER TABLE public.grave_records ADD COLUMN IF NOT EXISTS cemetery_id uuid REFERENCES public.cemeteries(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_grave_records_cemetery ON public.grave_records (cemetery_id);
