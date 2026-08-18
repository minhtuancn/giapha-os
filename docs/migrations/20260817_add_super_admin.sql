-- Add super_admin role to user_role_enum
-- Run this migration to add super_admin role

-- First, add the new enum value
ALTER TYPE public.user_role_enum ADD VALUE 'super_admin';

-- Update the first user (vietkeynet@gmail.com) to super_admin
UPDATE auth_users 
SET role = 'super_admin' 
WHERE email = 'vietkeynet@gmail.com';

-- Update profiles table
UPDATE profiles 
SET role = 'super_admin' 
WHERE email = 'vietkeynet@gmail.com';

-- Update family_members for the user's families to owner
-- (The first user should already be owner of their families)

-- Verify
SELECT id, email, role FROM auth_users WHERE role = 'super_admin';
SELECT id, email, role FROM profiles WHERE role = 'super_admin';
