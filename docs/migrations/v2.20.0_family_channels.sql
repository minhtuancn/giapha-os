-- v2.20.0_family_channels.sql
-- Every family gets its own Telegram group and Zalo webhook; one shared pair
-- used to receive the events of all families. Activity rows name their family,
-- so that a new event is seen by its relatives. Idempotent.

ALTER TABLE notification_settings
  ADD COLUMN IF NOT EXISTS telegram_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telegram_bot_token TEXT,
  ADD COLUMN IF NOT EXISTS telegram_chat_id TEXT,
  ADD COLUMN IF NOT EXISTS zalo_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS zalo_webhook_url TEXT;

ALTER TABLE activity_feed ADD COLUMN IF NOT EXISTS family_id UUID;

UPDATE activity_feed a SET family_id = p.family_id
  FROM persons p WHERE p.id = a.subject_person_id AND a.family_id IS NULL;
UPDATE activity_feed a SET family_id = e.family_id
  FROM family_events e WHERE e.id = a.related_id AND a.related_type = 'family_event' AND a.family_id IS NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activity_feed_family_id_fkey') THEN
    ALTER TABLE activity_feed ADD CONSTRAINT activity_feed_family_id_fkey
      FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS activity_feed_family_id_created_at_idx ON activity_feed (family_id, created_at DESC);

-- The shared settings move to the family when there is only one: otherwise
-- nobody can say whose group it is, and its admin enters it again.
WITH shared AS (
  SELECT max(setting_value) FILTER (WHERE setting_key = 'telegram_enabled') = 'true' AS telegram_enabled,
         nullif(max(setting_value) FILTER (WHERE setting_key = 'telegram_bot_token'), '') AS token,
         nullif(max(setting_value) FILTER (WHERE setting_key = 'telegram_chat_id'), '') AS chat,
         max(setting_value) FILTER (WHERE setting_key = 'zalo_enabled') = 'true' AS zalo_enabled,
         nullif(max(setting_value) FILTER (WHERE setting_key = 'zalo_webhook_url'), '') AS webhook
    FROM family_settings
), only_one AS (
  SELECT (array_agg(id))[1] AS id FROM families
   WHERE deleted_at IS NULL AND NOT is_demo AND NOT is_template HAVING count(*) = 1
)
INSERT INTO notification_settings (family_id, telegram_enabled, telegram_bot_token, telegram_chat_id, zalo_enabled, zalo_webhook_url)
SELECT o.id, coalesce(s.telegram_enabled, false), s.token, s.chat, coalesce(s.zalo_enabled, false), s.webhook
  FROM shared s CROSS JOIN only_one o
 WHERE s.token IS NOT NULL OR s.webhook IS NOT NULL
ON CONFLICT (family_id) DO UPDATE
   SET telegram_enabled = excluded.telegram_enabled, telegram_bot_token = excluded.telegram_bot_token,
       telegram_chat_id = excluded.telegram_chat_id, zalo_enabled = excluded.zalo_enabled,
       zalo_webhook_url = excluded.zalo_webhook_url
 WHERE notification_settings.telegram_bot_token IS NULL AND notification_settings.zalo_webhook_url IS NULL;

-- Once moved, so that a later start cannot bring them back.
DELETE FROM family_settings
 WHERE (SELECT count(*) FROM families WHERE deleted_at IS NULL AND NOT is_demo AND NOT is_template) = 1
   AND setting_key IN ('telegram_enabled', 'telegram_bot_token', 'telegram_chat_id', 'telegram_phone', 'zalo_enabled', 'zalo_webhook_url',
                       'notify_on_member_added', 'notify_on_family_event', 'notify_on_birthday');
