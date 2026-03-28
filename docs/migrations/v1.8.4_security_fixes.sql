-- v1.8.4: Security fixes from Supabase advisors
-- Date: 2026-03-28

-- 1. Add RLS policies for family_event_attendees (was missing)
CREATE POLICY "Authenticated view attendees"
  ON public.family_event_attendees FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin editor manage attendees"
  ON public.family_event_attendees FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'editor'))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'editor'))
  );

-- 2. Set search_path on functions to prevent search_path injection
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_and_increment_ai_quota()
RETURNS TABLE(allowed boolean, remaining integer, reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sub public.subscriptions%ROWTYPE;
BEGIN
  SELECT * INTO sub
  FROM public.subscriptions
  WHERE is_active = true
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false::boolean, 0::int,
      'No subscription found. Please configure your own API key (BYOK) or contact admin.'::text;
    RETURN;
  END IF;

  IF sub.ai_requests_limit = -1 THEN
    RETURN QUERY SELECT true::boolean, (-1)::int, NULL::text;
    RETURN;
  END IF;

  IF sub.ai_requests_used >= sub.ai_requests_limit THEN
    RETURN QUERY SELECT
      false::boolean, 0::int,
      ('AI quota exhausted (' || sub.ai_requests_used || '/' || sub.ai_requests_limit || '). Resets next month.')::text;
    RETURN;
  END IF;

  UPDATE public.subscriptions
  SET ai_requests_used = ai_requests_used + 1, updated_at = now()
  WHERE id = sub.id;

  RETURN QUERY SELECT
    true::boolean,
    (sub.ai_requests_limit - sub.ai_requests_used - 1)::int,
    NULL::text;
END;
$$;

-- 3. Replace permissive INSERT policy on activity_feed
DROP POLICY IF EXISTS "Authenticated insert activity" ON public.activity_feed;

CREATE POLICY "Authenticated insert own activity"
  ON public.activity_feed FOR INSERT
  TO authenticated
  WITH CHECK (actor_user_id = auth.uid());
