-- v1.9.1: Add missing Prisma models for bot integration, reminders, and subscriptions
-- Tables: branch_bots, bot_conversations, reminder_logs, subscriptions

-- ============================================================================
-- branch_bots
-- ============================================================================
CREATE TABLE IF NOT EXISTS branch_bots (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id          UUID REFERENCES branches(id),
  platform           TEXT NOT NULL DEFAULT 'telegram',
  bot_token          TEXT,
  bot_username       TEXT,
  chat_id            TEXT,
  webhook_registered BOOLEAN DEFAULT false,
  is_active          BOOLEAN DEFAULT true,
  created_by         UUID REFERENCES profiles(id),
  created_at         TIMESTAMPTZ DEFAULT now(),
  updated_at         TIMESTAMPTZ DEFAULT now(),
  ai_provider        TEXT DEFAULT 'openai',
  ai_model           TEXT DEFAULT 'gpt-4o-mini',
  ai_api_key         TEXT,
  ai_base_url        TEXT,
  ai_system_prompt   TEXT,
  ai_enabled         BOOLEAN DEFAULT false,
  zalo_oa_id         TEXT,
  zalo_refresh_token TEXT
);

-- ============================================================================
-- bot_conversations
-- ============================================================================
CREATE TABLE IF NOT EXISTS bot_conversations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_bot_id     UUID NOT NULL REFERENCES branch_bots(id),
  telegram_chat_id  TEXT NOT NULL,
  telegram_user_id  TEXT,
  telegram_username TEXT,
  role              TEXT NOT NULL,
  content           TEXT NOT NULL,
  tokens_used       INT DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- reminder_logs
-- ============================================================================
CREATE TABLE IF NOT EXISTS reminder_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_bot_id  UUID REFERENCES branch_bots(id),
  reminder_type  TEXT NOT NULL,
  subject_id     TEXT NOT NULL,
  days_before    INT NOT NULL,
  scheduled_date DATE NOT NULL,
  platform       TEXT NOT NULL DEFAULT 'telegram',
  status         TEXT NOT NULL DEFAULT 'sent',
  error_message  TEXT,
  sent_at        TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- subscriptions
-- ============================================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan              TEXT NOT NULL DEFAULT 'free',
  ai_requests_limit INT NOT NULL DEFAULT 0,
  ai_requests_used  INT NOT NULL DEFAULT 0,
  reset_at          TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  is_active         BOOLEAN DEFAULT true,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- RLS Policies (enable RLS, admin full access)
-- ============================================================================
ALTER TABLE branch_bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE bot_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_full_access" ON branch_bots FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "admin_full_access" ON bot_conversations FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "admin_full_access" ON reminder_logs FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "admin_full_access" ON subscriptions FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
