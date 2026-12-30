-- v2.26.0_person_proposals.sql
-- Corrections that members propose, who used an invitation, invitations that
-- are paused, and accounts without a password. Only additions, which
-- `prisma db push` makes as well.

-- Accounts that Google or Facebook made and nobody changed since have a random
-- password their owner never saw. Only looked at once, when the column is new.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'auth_users' AND column_name = 'has_password') THEN
    ALTER TABLE auth_users ADD COLUMN has_password BOOLEAN NOT NULL DEFAULT true;
    UPDATE auth_users u SET has_password = false
    WHERE u.updated_at < u.created_at + INTERVAL '1 minute'
      AND EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = u.id AND a.created_at < u.created_at + INTERVAL '1 minute');
  END IF;
END $$;
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS paused_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS invitation_uses (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  invitation_id UUID NOT NULL,
  user_id UUID NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT invitation_uses_pkey PRIMARY KEY (id),
  CONSTRAINT invitation_uses_invitation_id_fkey FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS invitation_uses_invitation_id_user_id_key ON invitation_uses (invitation_id, user_id);

CREATE TABLE IF NOT EXISTS person_proposals (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL,
  person_id UUID NOT NULL,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL,
  "values" JSONB NOT NULL DEFAULT '{}',
  before JSONB NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT NOT NULL DEFAULT '',
  decided_by UUID,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT person_proposals_pkey PRIMARY KEY (id),
  CONSTRAINT person_proposals_family_id_fkey FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT person_proposals_person_id_fkey FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS person_proposals_family_id_status_idx ON person_proposals (family_id, status);
CREATE INDEX IF NOT EXISTS person_proposals_user_id_idx ON person_proposals (user_id);

-- Those who came in before are known from their profile.
INSERT INTO invitation_uses (invitation_id, user_id, used_at)
SELECT i.id, p.id, p.updated_at FROM profiles p JOIN invitations i ON i.token = p.invited_via_token
ON CONFLICT DO NOTHING;
