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
INSERT INTO groups (id, family_id, name, slug, description, is_public, created_by)
  VALUES ('b6000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', 'SECRETB Group', 'nhom-bi-mat', 'SECRETB', false, '00000000-0000-0000-0000-0000000000b0') ON CONFLICT DO NOTHING;
INSERT INTO group_members (group_id, user_id, role)
  VALUES ('b6000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b0', 'owner') ON CONFLICT DO NOTHING;
INSERT INTO posts (id, family_id, group_id, author_id, content)
  VALUES ('b7000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', 'b6000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b0', 'SECRETB post') ON CONFLICT DO NOTHING;
INSERT INTO post_comments (post_id, author_id, content)
  VALUES ('b7000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b0', 'SECRETB comment');
INSERT INTO stories (id, person_id, title, content, family_id)
  VALUES ('b8000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'SECRETB Story', 'SECRETB', '00000000-0000-0000-0000-0000000000b2') ON CONFLICT DO NOTHING;
INSERT INTO story_comments (story_id, content)
  VALUES ('b8000000-0000-0000-0000-000000000001', 'SECRETB comment');
INSERT INTO webhooks (id, family_id, url, secret_hash, events, description, updated_at)
  VALUES ('b9000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', 'https://secretb.example', 'SECRETB', '{person.created}', 'SECRETB', now()) ON CONFLICT DO NOTHING;
INSERT INTO webhook_deliveries (webhook_id, event_type, payload)
  VALUES ('b9000000-0000-0000-0000-000000000001', 'person.created', '"SECRETB"');
INSERT INTO assistant_conversations (id, family_id, user_id, title)
  VALUES ('ba000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b0', 'SECRETB talk') ON CONFLICT DO NOTHING;
INSERT INTO assistant_messages (conversation_id, role, content, source)
  VALUES ('ba000000-0000-0000-0000-000000000001', 'user', 'SECRETB question', 'local');

-- A family that chose to be public: visitors see its tree with the names of
-- living people masked, and nothing else.
INSERT INTO families (id, name, slug, created_by, is_public, status)
  VALUES ('00000000-0000-0000-0000-0000000000c2', 'Họ Công Khai', 'cong-khai', '00000000-0000-0000-0000-0000000000b0', true, 'active') ON CONFLICT DO NOTHING;
INSERT INTO family_public_profiles (family_id, display_name, is_listed_public, share_enabled, share_token)
  VALUES ('00000000-0000-0000-0000-0000000000c2', 'Họ Công Khai', true, true, 'e2e-share-link') ON CONFLICT DO NOTHING;
INSERT INTO persons (id, full_name, gender, generation, birth_year, death_year, is_deceased, note, family_id) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Trần Thủy Tổ', 'male', 1, 1900, 1970, true, 'SECRETC note', '00000000-0000-0000-0000-0000000000c2'),
  ('c0000000-0000-0000-0000-000000000002', 'Trần Văn Khánh', 'male', 2, 1960, NULL, false, 'SECRETC note', '00000000-0000-0000-0000-0000000000c2') ON CONFLICT DO NOTHING;
INSERT INTO relationships (id, type, person_a, person_b, note, family_id)
  VALUES ('c4000000-0000-0000-0000-000000000001', 'biological_child', 'c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'SECRETC', '00000000-0000-0000-0000-0000000000c2') ON CONFLICT DO NOTHING;

-- The operator of the deployment, for the pages under /admin. Same password as the others.
INSERT INTO auth_users (id, email, password_hash)
SELECT '00000000-0000-0000-0000-0000000000c1', 'super@test.com', password_hash FROM auth_users WHERE email = 'admin@example.com'
ON CONFLICT DO NOTHING;
INSERT INTO profiles (id, role, is_active, account_status)
VALUES ('00000000-0000-0000-0000-0000000000c1', 'super_admin', true, 'active')
ON CONFLICT (id) DO UPDATE SET role = 'super_admin';

-- One account that looks after two families, for linking people between them.
INSERT INTO auth_users (id, email, password_hash)
SELECT '00000000-0000-0000-0000-0000000000d0', 'two@test.com', password_hash FROM auth_users WHERE email = 'admin@example.com'
ON CONFLICT DO NOTHING;
INSERT INTO profiles (id, role, is_active, account_status)
  VALUES ('00000000-0000-0000-0000-0000000000d0', 'member', true, 'active') ON CONFLICT DO NOTHING;
INSERT INTO families (id, name, slug, created_by, is_public, status) VALUES
  ('00000000-0000-0000-0000-0000000000d2', 'Họ Nội', 'ho-noi', '00000000-0000-0000-0000-0000000000d0', false, 'active'),
  ('00000000-0000-0000-0000-0000000000d3', 'Họ Ngoại', 'ho-ngoai', '00000000-0000-0000-0000-0000000000d0', false, 'active') ON CONFLICT DO NOTHING;
INSERT INTO family_members (family_id, user_id, role) VALUES
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d0', 'owner'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d0', 'editor') ON CONFLICT DO NOTHING;
INSERT INTO persons (id, full_name, gender, generation, birth_year, family_id) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'Lê Văn Gốc', 'male', 3, 1940, '00000000-0000-0000-0000-0000000000d2'),
  ('d0000000-0000-0000-0000-000000000002', 'Lê Thị Hoa', 'female', NULL, NULL, '00000000-0000-0000-0000-0000000000d2'),
  ('d0000000-0000-0000-0000-000000000003', 'Lê Thị Hoa', 'female', 9, 1970, '00000000-0000-0000-0000-0000000000d3'),
  ('d0000000-0000-0000-0000-000000000004', 'Phạm Văn Cháu', 'male', 9, 1972, '00000000-0000-0000-0000-0000000000d3') ON CONFLICT DO NOTHING;
