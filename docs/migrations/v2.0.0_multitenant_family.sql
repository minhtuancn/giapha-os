-- Migration for Multi-tenant: Add family_id to all core tables

-- 1. Add family_id columns
ALTER TABLE public.persons ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.branches ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.relationships ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.family_events ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.grave_records ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS idx_persons_family_id ON public.persons(family_id);
CREATE INDEX IF NOT EXISTS idx_branches_family_id ON public.branches(family_id);
CREATE INDEX IF NOT EXISTS idx_relationships_family_id ON public.relationships(family_id);
CREATE INDEX IF NOT EXISTS idx_family_events_family_id ON public.family_events(family_id);
CREATE INDEX IF NOT EXISTS idx_grave_records_family_id ON public.grave_records(family_id);
CREATE INDEX IF NOT EXISTS idx_stories_family_id ON public.stories(family_id);

-- 3. Data Migration: Create a default family and map existing records to it
DO $$
DECLARE
    default_family_id UUID;
    system_user_id UUID;
BEGIN
    -- Get first admin user or first active user
    SELECT id INTO system_user_id FROM auth.users ORDER BY created_at ASC LIMIT 1;
    
    IF system_user_id IS NULL THEN
        RETURN; -- No users exist, no migration needed
    END IF;

    -- Create default family if no family exists
    IF NOT EXISTS (SELECT 1 FROM public.families LIMIT 1) THEN
        INSERT INTO public.families (id, name, slug, description, created_by, is_public, status)
        VALUES (
            gen_random_uuid(),
            'Gia Phả Gốc',
            'gia-pha-goc',
            'Gia phả mặc định hệ thống',
            system_user_id,
            false,
            'active'
        ) RETURNING id INTO default_family_id;

        -- Add default user to family_members as owner
        INSERT INTO public.family_members (family_id, user_id, role)
        VALUES (default_family_id, system_user_id, 'owner');
    ELSE
        -- Get the oldest active family
        SELECT id INTO default_family_id FROM public.families ORDER BY created_at ASC LIMIT 1;
    END IF;

    -- Map existing records to the default family
    UPDATE public.persons SET family_id = default_family_id WHERE family_id IS NULL;
    UPDATE public.branches SET family_id = default_family_id WHERE family_id IS NULL;
    UPDATE public.relationships SET family_id = default_family_id WHERE family_id IS NULL;
    UPDATE public.family_events SET family_id = default_family_id WHERE family_id IS NULL;
    UPDATE public.grave_records SET family_id = default_family_id WHERE family_id IS NULL;
    UPDATE public.stories SET family_id = default_family_id WHERE family_id IS NULL;
END $$;
