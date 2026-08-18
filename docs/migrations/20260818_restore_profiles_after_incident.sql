-- RECOVERY: recreate minimal profiles after the 2026-08-18 provinces migration
-- incident (TRUNCATE CASCADE removed profiles/persons data). auth_users survived,
-- so we restore profiles by id so existing accounts can log in again.
INSERT INTO profiles (id, role, is_active, account_status, created_at, updated_at) VALUES
  ('68c14083-1a11-4257-9d72-7d1cc1fc464b', 'super_admin', true, 'active', now(), now()),
  ('f72b1678-78a8-473b-9d09-04beba9b2a2b', 'member', true, 'active', now(), now()),
  ('fdbcdb70-bd5b-456b-acfc-8315f9b8f888', 'member', true, 'active', now(), now())
ON CONFLICT (id) DO NOTHING;
