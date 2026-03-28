-- v1.8.5: Performance — FK indexes + RLS auth.uid() initplan optimization
-- Date: 2026-03-28

-- ============================================================================
-- 1. Add missing FK indexes (28 indexes)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_activity_feed_actor_user_id ON public.activity_feed(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_subject_person_id ON public.activity_feed(subject_person_id);
CREATE INDEX IF NOT EXISTS idx_announcements_created_by ON public.announcements(created_by);
CREATE INDEX IF NOT EXISTS idx_audit_log_changed_by ON public.audit_log(changed_by);
CREATE INDEX IF NOT EXISTS idx_branch_bots_created_by ON public.branch_bots(created_by);
CREATE INDEX IF NOT EXISTS idx_branches_created_by ON public.branches(created_by);
CREATE INDEX IF NOT EXISTS idx_branches_root_person_id ON public.branches(root_person_id);
CREATE INDEX IF NOT EXISTS idx_family_event_attendees_person_id ON public.family_event_attendees(person_id);
CREATE INDEX IF NOT EXISTS idx_family_event_photos_event_id ON public.family_event_photos(event_id);
CREATE INDEX IF NOT EXISTS idx_family_event_photos_uploaded_by ON public.family_event_photos(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_family_events_branch_id ON public.family_events(branch_id);
CREATE INDEX IF NOT EXISTS idx_family_events_created_by ON public.family_events(created_by);
CREATE INDEX IF NOT EXISTS idx_family_events_organizer_person_id ON public.family_events(organizer_person_id);
CREATE INDEX IF NOT EXISTS idx_family_settings_updated_by ON public.family_settings(updated_by);
CREATE INDEX IF NOT EXISTS idx_grave_photos_uploaded_by ON public.grave_photos(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_grave_records_branch_head_person_id ON public.grave_records(branch_head_person_id);
CREATE INDEX IF NOT EXISTS idx_grave_records_caretaker_person_id ON public.grave_records(caretaker_person_id);
CREATE INDEX IF NOT EXISTS idx_invitations_branch_id ON public.invitations(branch_id);
CREATE INDEX IF NOT EXISTS idx_invitations_invited_by ON public.invitations(invited_by);
CREATE INDEX IF NOT EXISTS idx_person_details_national_id_verified_by ON public.person_details_private(national_id_verified_by);
CREATE INDEX IF NOT EXISTS idx_person_photos_uploaded_by ON public.person_photos(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_persons_branch_id ON public.persons(branch_id);
CREATE INDEX IF NOT EXISTS idx_profiles_approved_by ON public.profiles(approved_by);
CREATE INDEX IF NOT EXISTS idx_profiles_linked_person_id ON public.profiles(linked_person_id);
CREATE INDEX IF NOT EXISTS idx_profiles_verified_father_id ON public.profiles(verified_father_id);
CREATE INDEX IF NOT EXISTS idx_profiles_verified_mother_id ON public.profiles(verified_mother_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_default_branch_id ON public.user_preferences(default_branch_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_default_root_person_id ON public.user_preferences(default_root_person_id);

-- ============================================================================
-- 2. RLS initplan optimization: (select auth.uid()) instead of auth.uid()
--    Prevents per-row re-evaluation of auth functions
-- ============================================================================

-- Simple direct comparisons
DROP POLICY IF EXISTS "Authenticated insert own activity" ON public.activity_feed;
CREATE POLICY "Authenticated insert own activity" ON public.activity_feed FOR INSERT TO authenticated
  WITH CHECK (actor_user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can insert audit logs" ON public.audit_log;
CREATE POLICY "Authenticated users can insert audit logs" ON public.audit_log FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = changed_by);

DROP POLICY IF EXISTS "Authenticated users can insert custom events" ON public.custom_events;
CREATE POLICY "Authenticated users can insert custom events" ON public.custom_events FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = created_by);

DROP POLICY IF EXISTS "Users can delete own custom events" ON public.custom_events;
CREATE POLICY "Users can delete own custom events" ON public.custom_events FOR DELETE TO authenticated
  USING (((select auth.uid()) = created_by) OR is_admin());

DROP POLICY IF EXISTS "Users can update own custom events" ON public.custom_events;
CREATE POLICY "Users can update own custom events" ON public.custom_events FOR UPDATE TO authenticated
  USING (((select auth.uid()) = created_by) OR is_admin());

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users manage own preferences" ON public.user_preferences;
CREATE POLICY "Users manage own preferences" ON public.user_preferences FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- Admin-only policies
DROP POLICY IF EXISTS "Admins manage announcements" ON public.announcements;
CREATE POLICY "Admins manage announcements" ON public.announcements FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins can read audit logs" ON public.audit_log;
CREATE POLICY "Admins can read audit logs" ON public.audit_log FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins view conversations" ON public.bot_conversations;
CREATE POLICY "Admins view conversations" ON public.bot_conversations FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage branch bots" ON public.branch_bots;
CREATE POLICY "Admins manage branch bots" ON public.branch_bots FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins view reminder logs" ON public.reminder_logs;
CREATE POLICY "Admins view reminder logs" ON public.reminder_logs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

DROP POLICY IF EXISTS "Admins manage subscriptions" ON public.subscriptions;
CREATE POLICY "Admins manage subscriptions" ON public.subscriptions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role = 'admin'));

-- Editor/Admin policies
DROP POLICY IF EXISTS "Editors can manage branches" ON public.branches;
CREATE POLICY "Editors can manage branches" ON public.branches FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Admin editor manage attendees" ON public.family_event_attendees;
CREATE POLICY "Admin editor manage attendees" ON public.family_event_attendees FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors manage event photos" ON public.family_event_photos;
CREATE POLICY "Editors manage event photos" ON public.family_event_photos FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors manage events" ON public.family_events;
CREATE POLICY "Editors manage events" ON public.family_events FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors can manage grave events" ON public.grave_events;
CREATE POLICY "Editors can manage grave events" ON public.grave_events FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors can manage grave photos" ON public.grave_photos;
CREATE POLICY "Editors can manage grave photos" ON public.grave_photos FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors can manage grave records" ON public.grave_records;
CREATE POLICY "Editors can manage grave records" ON public.grave_records FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors manage invitations" ON public.invitations;
CREATE POLICY "Editors manage invitations" ON public.invitations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors and admins can delete photos" ON public.person_photos;
CREATE POLICY "Editors and admins can delete photos" ON public.person_photos FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));

DROP POLICY IF EXISTS "Editors and admins can insert photos" ON public.person_photos;
CREATE POLICY "Editors and admins can insert photos" ON public.person_photos FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (select auth.uid()) AND profiles.role IN ('admin', 'editor')));
