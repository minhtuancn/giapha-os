-- Migration: AI configs + conversation columns
-- v2.7.0

-- Create AI config table
CREATE TABLE IF NOT EXISTS "AiConfig" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "family_id" UUID NOT NULL REFERENCES "Family"("id") ON DELETE CASCADE,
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

CREATE UNIQUE INDEX IF NOT EXISTS "AiConfig_family_id_key" ON "AiConfig"("family_id");
CREATE INDEX IF NOT EXISTS "AiConfig_family_id_idx" ON "AiConfig"("family_id");

-- Add family_id and user_id to conversations for dashboard AI chat (if table exists)
DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE tablename = 'BotConversation') THEN
        ALTER TABLE "BotConversation"
            ADD COLUMN IF NOT EXISTS "family_id" UUID;
        ALTER TABLE "BotConversation"
            ADD COLUMN IF NOT EXISTS "user_id" UUID;
        CREATE INDEX IF NOT EXISTS "BotConversation_family_id_idx" ON "BotConversation"("family_id");
        CREATE INDEX IF NOT EXISTS "BotConversation_user_id_idx" ON "BotConversation"("user_id");
    END IF;
END $$;