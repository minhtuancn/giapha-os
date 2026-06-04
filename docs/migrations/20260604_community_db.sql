-- Community feature: family public profiles and connections
-- Run after main schema is applied

CREATE TABLE IF NOT EXISTS family_public_profiles (
  family_id UUID PRIMARY KEY REFERENCES families(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  region TEXT,
  founder_name TEXT,
  founding_year INTEGER,
  avatar_url TEXT,
  banner_color TEXT DEFAULT '#3b82f6',
  is_listed_public BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  target_family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_family_id, target_family_id)
);

CREATE INDEX IF NOT EXISTS idx_family_public_profiles_listed ON family_public_profiles(is_listed_public) WHERE is_listed_public = TRUE;
CREATE INDEX IF NOT EXISTS idx_family_connections_requester ON family_connections(requester_family_id);
CREATE INDEX IF NOT EXISTS idx_family_connections_target ON family_connections(target_family_id);

-- Seed some example public family profiles
INSERT INTO family_public_profiles (family_id, display_name, region, founder_name, founding_year, is_listed_public)
SELECT id, name || ' - ' || 'Ninh Bình', 'Ninh Bình', 'Nguyễn Văn A', 2006, TRUE
FROM families WHERE name LIKE '%Nguy%E1%BB%85n%' LIMIT 1
ON CONFLICT (family_id) DO NOTHING;
