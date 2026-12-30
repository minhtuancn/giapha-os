-- v2.30.0_payments.sql
-- Transfers to the bank account of the operator, support for the project, and
-- who brought whom. Only additions, which `prisma db push` makes as well.

ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS payer_name TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS note TEXT NOT NULL DEFAULT '';
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS show_name BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS said_at TIMESTAMPTZ;
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS settled_by UUID;

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referred_by UUID;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_key ON profiles (referral_code);
CREATE INDEX IF NOT EXISTS profiles_referred_by_idx ON profiles (referred_by);
