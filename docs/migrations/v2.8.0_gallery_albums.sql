-- v2.8.0_gallery_albums.sql
-- Album nhóm ảnh theo hoạt động / thời gian / sự kiện cho mỗi dòng họ

CREATE TABLE IF NOT EXISTS public.gallery_albums (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   uuid REFERENCES public.families(id) ON DELETE CASCADE,
  name        text NOT NULL,
  description text DEFAULT '',
  cover_path  text DEFAULT '',
  sort_order  integer DEFAULT 0,
  created_by  uuid,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_albums_family ON public.gallery_albums (family_id);

ALTER TABLE public.gallery_items ADD COLUMN IF NOT EXISTS album_id uuid REFERENCES public.gallery_albums(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_gallery_items_album ON public.gallery_items (album_id);
