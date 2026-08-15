-- Migration v2.7.1 — Grave maintenance reminders
-- Extends notification_settings with grave maintenance reminder options.

BEGIN;

-- Extend notification_settings table
ALTER TABLE public.notification_settings
  ADD COLUMN IF NOT EXISTS grave_maintenance_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grave_maintenance_days_before INT[] NOT NULL DEFAULT '{3,1}',
  ADD COLUMN IF NOT EXISTS grave_maintenance_custom_lunar_days INT[] NOT NULL DEFAULT '{1,15}';

-- Add column comments
COMMENT ON COLUMN public.notification_settings.grave_maintenance_enabled
  IS 'Enable grave maintenance reminders (chăm mộ định kỳ)';
COMMENT ON COLUMN public.notification_settings.grave_maintenance_days_before
  IS 'Days before death anniversary to send grave maintenance reminder (e.g., {3,1} = 3 days before, 1 day before)';
COMMENT ON COLUMN public.notification_settings.grave_maintenance_custom_lunar_days
  IS 'Recurring lunar days for grave maintenance (e.g., {1,15} = 1st and 15th of each lunar month)';

COMMIT;
