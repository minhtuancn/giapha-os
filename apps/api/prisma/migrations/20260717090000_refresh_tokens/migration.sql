-- Create refresh_tokens for local JWT refresh-token rotation.
-- This migration is intentionally idempotent to support installations that applied
-- docs/migrations/v2.6.0_refresh_tokens.sql before Prisma migrations were enabled.

CREATE TABLE IF NOT EXISTS "refresh_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "refresh_tokens"
    ADD COLUMN IF NOT EXISTS "revoked_at" TIMESTAMPTZ;

DO $$
DECLARE
    constraint_definition TEXT;
BEGIN
    SELECT pg_get_constraintdef(oid)
    INTO constraint_definition
    FROM pg_constraint
    WHERE conname = 'refresh_tokens_user_id_fkey'
      AND conrelid = 'refresh_tokens'::regclass;

    IF constraint_definition IS NOT NULL
       AND (constraint_definition NOT LIKE '%ON DELETE CASCADE%'
         OR constraint_definition NOT LIKE '%ON UPDATE CASCADE%') THEN
        ALTER TABLE "refresh_tokens"
            DROP CONSTRAINT "refresh_tokens_user_id_fkey";
        constraint_definition := NULL;
    END IF;

    IF constraint_definition IS NULL THEN
        ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "refresh_tokens_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "auth_users"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");
CREATE INDEX IF NOT EXISTS "refresh_tokens_token_hash_idx" ON "refresh_tokens"("token_hash");
CREATE INDEX IF NOT EXISTS "refresh_tokens_expires_at_idx" ON "refresh_tokens"("expires_at");
