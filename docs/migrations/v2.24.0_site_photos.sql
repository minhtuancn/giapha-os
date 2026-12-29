-- v2.24.0_site_photos.sql
-- Pictures of a shared cemetery and the graves in it. Only a new table, which
-- `prisma db push` adds as well.

CREATE TABLE IF NOT EXISTS site_photos (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL,
  storage_path TEXT NOT NULL,
  is_panorama BOOLEAN NOT NULL DEFAULT false,
  caption TEXT NOT NULL DEFAULT '',
  gps_lat DOUBLE PRECISION,
  gps_lng DOUBLE PRECISION,
  taken_on DATE,
  grave_id text,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT site_photos_pkey PRIMARY KEY (id),
  CONSTRAINT site_photos_site_id_fkey FOREIGN KEY (site_id) REFERENCES cemetery_sites(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS site_photos_site_id_created_at_idx ON site_photos (site_id, created_at DESC);
