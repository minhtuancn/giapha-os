-- Drop the existing unique constraint/index that blocks multiple marriages
-- between the same pair of persons. Some Prisma generations emit this as a
-- constraint, others as a plain unique index — drop both forms.
ALTER TABLE "relationships" DROP CONSTRAINT IF EXISTS "relationships_person_a_person_b_type_key";
DROP INDEX IF EXISTS "relationships_person_a_person_b_type_key";

-- Add new unique constraint that includes marriage_order,
-- allowing multiple marriages between same persons with different orders
ALTER TABLE "relationships" ADD CONSTRAINT "relationships_person_a_person_b_type_marriage_order_key"
  UNIQUE ("person_a", "person_b", "type", "marriage_order");
