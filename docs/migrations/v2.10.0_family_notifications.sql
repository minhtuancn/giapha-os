-- v2.10.0_family_notifications.sql
-- Reminder settings and their log belong to one family. Idempotent.

-- Reminders used to be configured once for the whole deployment, so everyone
-- on the list was told about every family. They now belong to a family. The old
-- shared row is kept for the only family, if there is just one, and is ignored
-- otherwise: each family sets up its own reminders.
ALTER TABLE notification_settings
  ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES families(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS notification_settings_family_id_key ON notification_settings (family_id);
UPDATE notification_settings SET family_id = (SELECT id FROM families)
  WHERE (SELECT count(*) FROM families) = 1
    AND id = (SELECT id FROM notification_settings ORDER BY updated_at DESC LIMIT 1)
    AND NOT EXISTS (SELECT 1 FROM notification_settings WHERE family_id IS NOT NULL);

ALTER TABLE notification_log
  ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES families(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS notification_log_family_id_sent_at_idx ON notification_log (family_id, sent_at);
UPDATE notification_log l SET family_id = p.family_id
  FROM persons p WHERE l.person_id = p.id AND l.family_id IS NULL;
