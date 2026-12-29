-- v2.22.0_shared_cemeteries.sql
-- Cemeteries shared by every family, the graves in them of people who are in no
-- family tree, what users send in about them, and a board for each. Only new
-- tables and one new column, which `prisma db push` adds as well.

ALTER TABLE cemeteries ADD COLUMN IF NOT EXISTS site_id UUID;

CREATE TABLE IF NOT EXISTS "cemetery_sites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'village',
    "description" TEXT NOT NULL DEFAULT '',
    "gps_lat" DOUBLE PRECISION,
    "gps_lng" DOUBLE PRECISION,
    "boundary" JSONB NOT NULL DEFAULT '[]',
    "manager_user_id" UUID,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cemetery_sites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "site_graves" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "site_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "birth_year" INTEGER,
    "death_year" INTEGER,
    "gps_lat" DOUBLE PRECISION,
    "gps_lng" DOUBLE PRECISION,
    "note" TEXT NOT NULL DEFAULT '',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_graves_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "site_graves_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "cemetery_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "site_proposals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "site_id" UUID,
    "kind" TEXT NOT NULL,
    "values" JSONB NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID,
    "cemetery_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reason" TEXT NOT NULL DEFAULT '',
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_proposals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "site_proposals_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "cemetery_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "site_posts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "site_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_posts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "site_posts_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "cemetery_sites"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cemeteries_site_id_fkey') THEN
    ALTER TABLE cemeteries ADD CONSTRAINT "cemeteries_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "cemetery_sites"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "cemeteries_site_id_idx" ON "cemeteries"("site_id");
CREATE INDEX IF NOT EXISTS "site_graves_site_id_idx" ON "site_graves"("site_id");
CREATE INDEX IF NOT EXISTS "site_proposals_status_site_id_idx" ON "site_proposals"("status", "site_id");
CREATE INDEX IF NOT EXISTS "site_proposals_user_id_idx" ON "site_proposals"("user_id");
CREATE INDEX IF NOT EXISTS "site_posts_site_id_created_at_idx" ON "site_posts"("site_id", "created_at" DESC);
