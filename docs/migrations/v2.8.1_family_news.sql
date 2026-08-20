-- v2.8.1_family_news.sql
-- Tin tức / thông báo theo từng dòng họ (family-scoped)

CREATE TABLE IF NOT EXISTS public.family_news (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   uuid REFERENCES public.families(id) ON DELETE CASCADE,
  title       text NOT NULL,
  content     text DEFAULT '',
  author_id   uuid,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_news_family ON public.family_news (family_id);
CREATE INDEX IF NOT EXISTS idx_family_news_created ON public.family_news (created_at DESC);
