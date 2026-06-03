-- ============================================================
-- PostgreSQL Native Row-Level Security (RLS)
-- Chạy sau khi đã loại bỏ Supabase RLS
-- ============================================================

-- Helper functions
CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS UUID AS $$
  SELECT current_setting('app.current_user_id', true)::UUID;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app.current_user_role() RETURNS TEXT AS $$
  SELECT current_setting('app.current_user_role', true);
$$ LANGUAGE sql STABLE;

-- Kích hoạt RLS trên các bảng chính
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE grave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_details_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_items ENABLE ROW LEVEL SECURITY;

-- Policy cho persons
CREATE POLICY persons_admin_all ON persons
  FOR ALL
  USING (app.current_user_role() = 'admin')
  WITH CHECK (app.current_user_role() = 'admin');

CREATE POLICY persons_editor_all ON persons
  FOR ALL
  USING (app.current_user_role() = 'editor')
  WITH CHECK (app.current_user_role() = 'editor');

CREATE POLICY persons_member_select_public ON persons
  FOR SELECT
  USING (app.current_user_role() = 'member' AND privacy_level = 'public');

-- Policy cho profiles
CREATE POLICY profiles_self ON profiles
  FOR SELECT
  USING (id = app.current_user_id() OR app.current_user_role() = 'admin');

-- Policy cho branches
CREATE POLICY branches_visible ON branches
  FOR SELECT
  USING (app.current_user_role() IN ('admin', 'editor', 'member'));

-- Policy cho relationships
CREATE POLICY relationships_visible ON relationships
  FOR SELECT
  USING (app.current_user_role() IN ('admin', 'editor', 'member'));
