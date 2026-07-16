-- Migration: ai_configs table + bot_conversations family_id/user_id
-- v2.7.0

-- Create ai_configs table
CREATE TABLE "ai_configs" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL REFERENCES "families"("id") ON DELETE CASCADE,
    "provider" TEXT NOT NULL DEFAULT 'openai',
    "model" TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    "base_url" TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    "api_key_encrypted" TEXT NOT NULL,
    "api_key_hint" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "ai_configs_family_id_key" ON "ai_configs"("family_id");
CREATE INDEX "ai_configs_family_id_idx" ON "ai_configs"("family_id");

-- Add family_id and user_id to bot_conversations for dashboard AI chat
ALTER TABLE "bot_conversations"
    ADD COLUMN IF NOT EXISTS "family_id" UUID,
    ADD COLUMN IF NOT EXISTS "user_id" UUID;

CREATE INDEX IF NOT EXISTS "bot_conversations_family_id_idx" ON "bot_conversations"("family_id");
CREATE INDEX IF NOT EXISTS "bot_conversations_user_id_idx" ON "bot_conversations"("user_id");