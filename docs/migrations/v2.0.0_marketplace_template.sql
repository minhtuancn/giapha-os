-- Add theme_template and custom_css to family_public_profiles
ALTER TABLE public.family_public_profiles ADD COLUMN IF NOT EXISTS theme_template TEXT DEFAULT 'classic' NOT NULL;
ALTER TABLE public.family_public_profiles ADD COLUMN IF NOT EXISTS custom_css TEXT;
