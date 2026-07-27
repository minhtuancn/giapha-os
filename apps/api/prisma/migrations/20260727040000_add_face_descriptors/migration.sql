-- AlterTable: Add face_descriptors to Person
ALTER TABLE "Person" ADD COLUMN "face_descriptors" JSONB;
