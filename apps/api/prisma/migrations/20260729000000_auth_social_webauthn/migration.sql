-- Enhance auth_sessions with device info
ALTER TABLE "auth_sessions"
  ADD COLUMN IF NOT EXISTS "device_name" TEXT,
  ADD COLUMN IF NOT EXISTS "ip_address" TEXT,
  ADD COLUMN IF NOT EXISTS "last_active_at" TIMESTAMPTZ;

-- Social Auth Accounts (Google, Facebook, etc.)
CREATE TABLE IF NOT EXISTS "accounts" (
    "id" UUID DEFAULT gen_random_uuid() NOT NULL,
    "user_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "email" TEXT,
    "avatar_url" TEXT,
    "created_at" TIMESTAMPTZ DEFAULT NOW() NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "accounts_provider_provider_account_id_key" UNIQUE ("provider", "provider_account_id")
);

-- Index on accounts.user_id
CREATE INDEX IF NOT EXISTS "accounts_user_id_idx" ON "accounts" ("user_id");

-- Foreign key: accounts.user_id -> auth_users.id
ALTER TABLE "accounts"
  ADD CONSTRAINT "accounts_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "auth_users"("id")
  ON DELETE CASCADE;

-- WebAuthn / Passkey credentials for biometric login
CREATE TABLE IF NOT EXISTS "webauthn_credentials" (
    "id" UUID DEFAULT gen_random_uuid() NOT NULL,
    "user_id" UUID NOT NULL,
    "credential_id" TEXT NOT NULL,
    "public_key" BYTEA NOT NULL,
    "counter" INTEGER DEFAULT 0 NOT NULL,
    "transports" TEXT,
    "device_name" TEXT,
    "created_at" TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    "last_used_at" TIMESTAMPTZ,

    CONSTRAINT "webauthn_credentials_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "webauthn_credentials_credential_id_key" UNIQUE ("credential_id")
);

-- Indexes
CREATE INDEX IF NOT EXISTS "webauthn_credentials_user_id_idx" ON "webauthn_credentials" ("user_id");

-- Foreign key: webauthn_credentials.user_id -> auth_users.id
ALTER TABLE "webauthn_credentials"
  ADD CONSTRAINT "webauthn_credentials_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "auth_users"("id")
  ON DELETE CASCADE;
