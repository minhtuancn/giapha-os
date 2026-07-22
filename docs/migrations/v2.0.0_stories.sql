-- v2.0.0 Migration: Add Stories & Comments
-- This migration adds support for attaching stories/memories and comments to persons.

-- 1. Create stories table
CREATE TABLE IF NOT EXISTS public.stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.persons(id) ON DELETE CASCADE,
  title TEXT,
  content TEXT NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stories_person_id ON public.stories(person_id);
CREATE INDEX IF NOT EXISTS idx_stories_created_at ON public.stories(created_at DESC);

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.stories;
CREATE POLICY "Enable read access for authenticated users" ON public.stories FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can insert stories" ON public.stories;
CREATE POLICY "Users can insert stories" ON public.stories FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can update own stories" ON public.stories;
CREATE POLICY "Users can update own stories" ON public.stories FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.is_admin());

DROP POLICY IF EXISTS "Users can delete own stories" ON public.stories;
CREATE POLICY "Users can delete own stories" ON public.stories FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.is_admin());

DROP TRIGGER IF EXISTS tr_stories_updated_at ON public.stories;
CREATE TRIGGER tr_stories_updated_at BEFORE UPDATE ON public.stories FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();

-- 2. Create story_comments table
CREATE TABLE IF NOT EXISTS public.story_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_story_comments_story_id ON public.story_comments(story_id);
CREATE INDEX IF NOT EXISTS idx_story_comments_created_at ON public.story_comments(created_at ASC);

ALTER TABLE public.story_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.story_comments;
CREATE POLICY "Enable read access for authenticated users" ON public.story_comments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can insert story comments" ON public.story_comments;
CREATE POLICY "Users can insert story comments" ON public.story_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can update own story comments" ON public.story_comments;
CREATE POLICY "Users can update own story comments" ON public.story_comments FOR UPDATE TO authenticated USING (auth.uid() = author_id OR public.is_admin());

DROP POLICY IF EXISTS "Users can delete own story comments" ON public.story_comments;
CREATE POLICY "Users can delete own story comments" ON public.story_comments FOR DELETE TO authenticated USING (auth.uid() = author_id OR public.is_admin());

DROP TRIGGER IF EXISTS tr_story_comments_updated_at ON public.story_comments;
CREATE TRIGGER tr_story_comments_updated_at BEFORE UPDATE ON public.story_comments FOR EACH ROW EXECUTE PROCEDURE public.handle_updated_at();
