-- A second family for the end-to-end tests. Every value starts with SECRETB, so
-- a test signed in to the sample family fails if one of them shows up.
-- Run after scripts/seed_sample_data.sql, on a test database only.
INSERT INTO auth_users (id, email, password_hash)
  SELECT '00000000-0000-0000-0000-0000000000b0', 'b@test.com', password_hash FROM auth_users WHERE email = 'admin@example.com'
  ON CONFLICT DO NOTHING;
INSERT INTO profiles (id, role, is_active, account_status)
  VALUES ('00000000-0000-0000-0000-0000000000b0', 'member', true, 'active') ON CONFLICT DO NOTHING;
INSERT INTO families (id, name, slug, created_by, is_public, status)
  VALUES ('00000000-0000-0000-0000-0000000000b2', 'SECRETB Family', 'bi-mat', '00000000-0000-0000-0000-0000000000b0', false, 'active') ON CONFLICT DO NOTHING;
INSERT INTO family_members (family_id, user_id, role)
  VALUES ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b0', 'owner') ON CONFLICT DO NOTHING;
INSERT INTO persons (id, full_name, gender, generation, is_deceased, note, family_id) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'SECRETB Father', 'male', 1, true, 'SECRETB note', '00000000-0000-0000-0000-0000000000b2'),
  ('b0000000-0000-0000-0000-000000000002', 'SECRETB Child', 'female', 2, false, 'SECRETB note', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO person_details_private (person_id, phone_number)
  VALUES ('b0000000-0000-0000-0000-000000000001', 'SECRETB-PHONE') ON CONFLICT DO NOTHING;
INSERT INTO branches (id, name, description, family_id)
  VALUES ('b1000000-0000-0000-0000-000000000001', 'SECRETB Branch', 'SECRETB', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO family_events (id, title, event_type, event_date, description, family_id)
  VALUES ('b2000000-0000-0000-0000-000000000001', 'SECRETB Gathering', 'reunion', '2026-01-01', 'SECRETB', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO grave_records (id, person_id, cemetery_name, epitaph, family_id)
  VALUES ('b3000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'SECRETB Cemetery', 'SECRETB', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO relationships (id, type, person_a, person_b, note, family_id)
  VALUES ('b4000000-0000-0000-0000-000000000001', 'biological_child', 'b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'SECRETB', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO custom_events (id, name, content, event_date, family_id)
  VALUES ('b5000000-0000-0000-0000-000000000001', 'SECRETB Event', 'SECRETB', '2026-01-01', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
