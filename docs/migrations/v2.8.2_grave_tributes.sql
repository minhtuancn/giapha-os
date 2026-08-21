-- v2.8.2_grave_tributes.sql
-- Mộ phần: kích thước + hình dạng + chữ bia + tương tác online (thắp hương/nến, hoa, lời thăm)

ALTER TABLE public.grave_records ADD COLUMN IF NOT EXISTS grave_size text;
ALTER TABLE public.grave_records ADD COLUMN IF NOT EXISTS grave_shape text;
ALTER TABLE public.grave_records ADD COLUMN IF NOT EXISTS headstone_text text;

CREATE TABLE IF NOT EXISTS public.grave_tributes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grave_id    uuid REFERENCES public.grave_records(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'incense', -- incense | candle | flower | condolence
  name        text NOT NULL DEFAULT 'Khách viếng',
  message     text DEFAULT '',
  created_at  timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_grave_tributes_grave ON public.grave_tributes (grave_id);
CREATE INDEX IF NOT EXISTS idx_grave_tributes_created ON public.grave_tributes (created_at DESC);
