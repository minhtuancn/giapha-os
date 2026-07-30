-- Drop FKs on persons table referencing communes
ALTER TABLE "persons" DROP CONSTRAINT IF EXISTS "persons_birth_commune_id_fkey";
ALTER TABLE "persons" DROP CONSTRAINT IF EXISTS "persons_residence_commune_id_fkey";

-- Drop Communes table
DROP TABLE IF EXISTS "communes";

-- Create Wards table
CREATE TABLE "wards" (
    "id" INTEGER NOT NULL,
    "province_id" SMALLINT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    CONSTRAINT "wards_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "wards_province_id_idx" ON "wards"("province_id");
ALTER TABLE "wards" ADD CONSTRAINT "wards_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rename columns in persons table
ALTER TABLE "persons" RENAME COLUMN "birth_commune_id" TO "birth_ward_id";
ALTER TABLE "persons" RENAME COLUMN "residence_commune_id" TO "residence_ward_id";

-- Reset data to NULL (since old IDs don't match new ward IDs)
UPDATE "persons" SET "birth_ward_id" = NULL, "residence_ward_id" = NULL;

-- Add new FKs to wards table
ALTER TABLE "persons" ADD CONSTRAINT "persons_birth_ward_id_fkey" FOREIGN KEY ("birth_ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "persons" ADD CONSTRAINT "persons_residence_ward_id_fkey" FOREIGN KEY ("residence_ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Verify indexes
CREATE INDEX IF NOT EXISTS "persons_birth_ward_id_idx" ON "persons"("birth_ward_id");
CREATE INDEX IF NOT EXISTS "persons_residence_ward_id_idx" ON "persons"("residence_ward_id");