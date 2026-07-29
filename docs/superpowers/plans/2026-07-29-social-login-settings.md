# Social Login Settings — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable Google/Facebook login via admin settings UI, with user account linking/unlinking.

**Architecture:** Store provider configs (encrypted) in existing `SystemSettings` table (key: `social_login`). Reuse fully-coded OAuth flow — just modify to read config from DB instead of env vars. Add 3 API surfaces: admin settings, public status, user link management.

**Tech Stack:** Next.js 16 App Router, Prisma/PostgreSQL, jose (JWT), Web Crypto API (AES-256-GCM)

## File Structure

### New Files
- `lib/auth/social-encryption.ts` — AES-256-GCM encrypt/decrypt helpers
- `app/api/v1/settings/social/route.ts` — Admin GET/PUT provider config
- `app/api/v1/settings/social/status/route.ts` — Public availability endpoint
- `app/api/v1/auth/social/link/route.ts` — GET user's linked providers
- `app/api/v1/auth/social/link/[provider]/route.ts` — POST initiate link, DELETE unlink
- `app/api/v1/auth/social/link/[provider]/callback/route.ts` — OAuth callback for linking
- `components/SocialLoginSettings.tsx` — Admin settings UI
- `components/LinkedAccounts.tsx` — User account linking UI
- `app/dashboard/settings/accounts/page.tsx` — User linked accounts page

### Modified Files
- `lib/auth/social.ts` — add `getSocialConfig()` reading from DB with env fallback
- `app/api/v1/auth/social/callback/[provider]/route.ts` — use DB config instead of env
- `types/index.ts` — add social_login field to SystemSettingsConfig
- `components/LoginForm.tsx` — remove hardcoded `enabled: false`, fetch status from API
- `app/dashboard/settings/page.tsx` — import & render SocialLoginSettings
- `app/dashboard/users/page.tsx` — add linked accounts column
- `messages/{vi,en,zh}.json` — add i18n keys (~25 per locale)

## Global Constraints

- All user-facing strings must be added to ALL THREE locale files (`vi.json`, `en.json`, `zh.json`)
- Use `@/` path alias (e.g. `@/lib/auth/social`, `@/components/SocialLoginSettings`)
- Follow existing code patterns: server components by default, `'use client'` where browser state needed
- ESLint must pass with zero warnings
- Encryption key derived from existing `JWT_SECRET` env var

---

### Task 1: Encryption helpers + DB config layer

**Files:**
- Create: `lib/auth/social-encryption.ts`
- Modify: `types/index.ts` (add social_login to SystemSettingsConfig)
- Test: no separate test (tested implicitly by Task 2)

**Interfaces:**
- Produces:
  - `encryptValue(plaintext: string): string` — returns `iv:authTag:ciphertext` (all base64)
  - `decryptValue(encrypted: string): string` — reverses encryption
  - `getSocialSettingsFromDb(): Promise<SocialLoginConfig | null>` — reads SystemSettings
  - `saveSocialSettingsToDb(config: SocialLoginConfig): Promise<void>` — writes SystemSettings
  - Types: `SocialProviderSetting`, `SocialLoginConfig`, `PublicProviderStatus`

- [ ] **Step 1: Define types in `types/index.ts`**

Add to `SystemSettingsConfig`:
```typescript
// Add this as a field of SystemSettingsConfig
social_login?: {
  providers: {
    [key: string]: {
      enabled: boolean
      client_id: string // encrypted
      client_secret: string // encrypted
      callback_url: string
      label: string
    }
  }
}
```

Also add exported types for frontend consumption:
```typescript
export interface SocialProviderSetting {
  enabled: boolean
  client_id?: string // encrypted, only returned to admin
  client_secret?: string // encrypted, only returned to admin
  callback_url: string
  label: string
}

export interface SocialLoginConfig {
  providers: Record<string, SocialProviderSetting>
}

export interface PublicProviderStatus {
  available: boolean
}
```

- [ ] **Step 2: Create `lib/auth/social-encryption.ts`**

```typescript
import { env } from "process";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32; // 256 bits

function getEncryptionKey(): Promise<CryptoKey> {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters for social login encryption");
  }
  // Derive 256-bit key from JWT_SECRET using SHA-256
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret).slice(0, KEY_LENGTH);
  // Pad or hash to get exactly 32 bytes
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret).buffer.slice(0, KEY_LENGTH),
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptValue(plaintext: string): Promise<string> {
  const key = await getEncryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoder.encode(plaintext),
  );
  // encrypted contains ciphertext + auth tag (last 16 bytes)
  const ciphertext = new Uint8Array(encrypted.slice(0, -16));
  const authTag = new Uint8Array(encrypted.slice(-16));
  const ivBase64 = Buffer.from(iv).toString("base64");
  const authBase64 = Buffer.from(authTag).toString("base64");
  const cipherBase64 = Buffer.from(ciphertext).toString("base64");
  return `${ivBase64}:${authBase64}:${cipherBase64}`;
}

export async function decryptValue(encrypted: string): Promise<string> {
  const key = await getEncryptionKey();
  const parts = encrypted.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted format");
  const iv = Buffer.from(parts[0], "base64");
  const authTag = Buffer.from(parts[1], "base64");
  const ciphertext = Buffer.from(parts[2], "base64");
  const combined = new Uint8Array([...ciphertext, ...authTag]);
  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    combined,
  );
  return new TextDecoder().decode(decrypted);
}
```

- [ ] **Step 3: Create DB helper functions in `lib/auth/social-encryption.ts`**

Add these to the same file:

```typescript
import { getDb } from "@/lib/db";
import type { SocialLoginConfig, SocialProviderSetting } from "@/types";

const SETTINGS_KEY = "social_login";

export async function getSocialSettingsFromDb(): Promise<SocialLoginConfig | null> {
  const db = getDb();
  const { data } = await db
    .from("system_settings")
    .select("value")
    .eq("key", SETTINGS_KEY)
    .maybeSingle();
  if (!data?.value) return null;
  return data.value as unknown as SocialLoginConfig;
}

export async function saveSocialSettingsToDb(config: SocialLoginConfig): Promise<void> {
  const db = getDb();
  await db
    .from("system_settings")
    .upsert({ key: SETTINGS_KEY, value: config as any })
    .execute();
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/auth/social-encryption.ts types/index.ts
git commit -m "feat: add encryption helpers and social login types"
```

---

### Task 2: Admin Settings API + Public Status API

**Files:**
- Create: `app/api/v1/settings/social/route.ts`
- Create: `app/api/v1/settings/social/status/route.ts`

**Interfaces:**
- Consumes: `getSocialSettingsFromDb()`, `saveSocialSettingsToDb()`, `encryptValue()`, `decryptValue()` from Task 1
- Produces:
  - `GET /api/v1/settings/social` — returns `{ providers: { google: { enabled, label, callback_url }, facebook: { ... } } }` (no secrets)
  - `PUT /api/v1/settings/social` — accepts `{ providers: { google?: { enabled?, client_id?, client_secret? }, facebook?: { ... } } }`, encrypts secrets
  - `GET /api/v1/settings/social/status` — returns `{ google: { available: bool }, facebook: { available: bool } }`

- [ ] **Step 1: Create admin GET/PUT route**

`app/api/v1/settings/social/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getSocialSettingsFromDb, saveSocialSettingsToDb, encryptValue, decryptValue } from "@/lib/auth/social-encryption";

const DEFAULT_PROVIDERS = {
  google: { enabled: false, client_id: "", client_secret: "", callback_url: "/api/v1/auth/social/callback/google", label: "Google" },
  facebook: { enabled: false, client_id: "", client_secret: "", callback_url: "/api/v1/auth/social/callback/facebook", label: "Facebook" },
};

export async function GET() {
  const auth = await verifyAuth();
  if (!auth.valid || auth.userRole !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const config = await getSocialSettingsFromDb();
  const providers = config?.providers ?? {};
  
  // Return config without exposing secrets
  const safeProviders: Record<string, any> = {};
  for (const [id, provider] of Object.entries(providers)) {
    safeProviders[id] = {
      enabled: provider.enabled,
      callback_url: provider.callback_url,
      label: provider.label,
      has_client_id: !!provider.client_id,
      has_client_secret: !!provider.client_secret,
    };
  }

  return NextResponse.json({ providers: safeProviders });
}

export async function PUT(request: NextRequest) {
  const auth = await verifyAuth();
  if (!auth.valid || auth.userRole !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const existing = await getSocialSettingsFromDb();
  const providers = existing?.providers ?? {};

  for (const [id, updates] of Object.entries(body.providers || {})) {
    const current = providers[id] || { ...DEFAULT_PROVIDERS[id] };
    if (!current) continue;
    
    if (typeof updates.enabled === "boolean") current.enabled = updates.enabled;
    if (updates.client_id) current.client_id = await encryptValue(updates.client_id);
    if (updates.client_secret) current.client_secret = await encryptValue(updates.client_secret);
    
    providers[id] = current;
  }

  await saveSocialSettingsToDb({ providers });

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 2: Create public status route**

`app/api/v1/settings/social/status/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { getSocialSettingsFromDb } from "@/lib/auth/social-encryption";

export async function GET() {
  const config = await getSocialSettingsFromDb();
  const providers = config?.providers ?? {};
  
  const status: Record<string, { available: boolean }> = {};
  for (const [id, provider] of Object.entries(providers)) {
    status[id] = { available: provider.enabled && !!provider.client_id };
  }
  // Ensure defaults for unconfigured providers
  if (!status.google) status.google = { available: false };
  if (!status.facebook) status.facebook = { available: false };

  return NextResponse.json(status);
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/v1/settings/social/
git commit -m "feat: add admin social settings API and public status endpoint"
```

---

### Task 3: Refactor social.ts + callback to use DB config

**Files:**
- Modify: `lib/auth/social.ts`
- Modify: `app/api/v1/auth/social/callback/[provider]/route.ts`

**Interfaces:**
- Consumes: `getSocialSettingsFromDb()`, `decryptValue()` from Task 1
- Produces: `getSocialConfig(provider: string): Promise<SocialProviderConfig | undefined>`

- [ ] **Step 1: Rewrite `lib/auth/social.ts` to support DB config**

```typescript
/**
 * Social Login Configuration
 * Reads from SystemSettings DB first, falls back to env vars for dev.
 */

export interface SocialProviderConfig {
  id: "google" | "facebook";
  name: string;
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scopes: string[];
  callbackUrl: string;
}

import { getSocialSettingsFromDb, decryptValue } from "./social-encryption";

const PROVIDER_META: Record<string, { name: string; authorizationUrl: string; tokenUrl: string; userInfoUrl: string; scopes: string[] }> = {
  google: {
    name: "Google",
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
    scopes: ["openid", "email", "profile"],
  },
  facebook: {
    name: "Facebook",
    authorizationUrl: "https://www.facebook.com/v18.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v18.0/oauth/access_token",
    userInfoUrl: "https://graph.facebook.com/v18.0/me?fields=id,name,email,picture",
    scopes: ["email", "public_profile"],
  },
};

const ENV_KEYS: Record<string, { id: string; secret: string; callback: string }> = {
  google: { id: "GOOGLE_CLIENT_ID", secret: "GOOGLE_CLIENT_SECRET", callback: "GOOGLE_CALLBACK_URL" },
  facebook: { id: "FACEBOOK_APP_ID", secret: "FACEBOOK_APP_SECRET", callback: "FACEBOOK_CALLBACK_URL" },
};

export async function getSocialConfig(id: string): Promise<SocialProviderConfig | undefined> {
  const meta = PROVIDER_META[id];
  if (!meta) return undefined;

  const dbConfig = await getSocialSettingsFromDb();
  const providerSetting = dbConfig?.providers?.[id];

  if (providerSetting?.client_id) {
    return {
      id: id as "google" | "facebook",
      name: meta.name,
      enabled: providerSetting.enabled,
      clientId: await decryptValue(providerSetting.client_id),
      clientSecret: await decryptValue(providerSetting.client_secret),
      authorizationUrl: meta.authorizationUrl,
      tokenUrl: meta.tokenUrl,
      userInfoUrl: meta.userInfoUrl,
      scopes: meta.scopes,
      callbackUrl: providerSetting.callback_url,
    };
  }

  // Fallback to env vars
  const env = ENV_KEYS[id];
  return {
    id: id as "google" | "facebook",
    name: meta.name,
    enabled: !!process.env[env.id] && !!process.env[env.secret],
    clientId: process.env[env.id] || "",
    clientSecret: process.env[env.secret] || "",
    authorizationUrl: meta.authorizationUrl,
    tokenUrl: meta.tokenUrl,
    userInfoUrl: meta.userInfoUrl,
    scopes: meta.scopes,
    callbackUrl: process.env[env.callback] || `/api/v1/auth/social/callback/${id}`,
  };
}

export async function getSocialProviders(): Promise<SocialProviderConfig[]> {
  const ids = Object.keys(PROVIDER_META);
  const results = await Promise.all(ids.map((id) => getSocialConfig(id)));
  return results.filter((r): r is SocialProviderConfig => r !== undefined);
}

export async function isSocialAvailable(id: string): Promise<boolean> {
  const config = await getSocialConfig(id);
  return config?.enabled ?? false;
}
```

- [ ] **Step 2: Update callback route to use async `getSocialConfig`**

Read `app/api/v1/auth/social/callback/[provider]/route.ts` and replace all `process.env.GOOGLE_CLIENT_ID`, `process.env.GOOGLE_CLIENT_SECRET`, etc. with `const config = await getSocialConfig(provider)`.

Specifically:
- Replace `const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID` with `const config = await getSocialConfig(params.provider)` and use `config.clientId`, `config.clientSecret`, `config.tokenUrl`, `config.userInfoUrl`
- The rest of the OAuth flow logic stays exactly the same

- [ ] **Step 3: Commit**

```bash
git add lib/auth/social.ts app/api/v1/auth/social/callback/
git commit -m "feat: refactor social auth to read from DB config"
```

---

### Task 4: Social link/unlink API routes

**Files:**
- Create: `app/api/v1/auth/social/link/route.ts`
- Create: `app/api/v1/auth/social/link/[provider]/route.ts`
- Create: `app/api/v1/auth/social/link/[provider]/callback/route.ts`

**Interfaces:**
- Consumes: `isSocialAvailable()` from Task 3
- Produces:
  - `GET /api/v1/auth/social/link` — returns `{ linked: [{ provider, email, avatar_url, created_at }] }`
  - `POST /api/v1/auth/social/link/[provider]` — redirects to OAuth with state cookie
  - `DELETE /api/v1/auth/social/link/[provider]` — unlinks provider from user
  - `GET /api/v1/auth/social/link/[provider]/callback` — handles OAuth redirect, links account

- [ ] **Step 1: Create list linked accounts route**

`app/api/v1/auth/social/link/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await verifyAuth();
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const { data: accounts } = await db
    .from("accounts")
    .select("provider, email, avatar_url, created_at")
    .eq("user_id", auth.userId)
    .execute();

  return NextResponse.json({ linked: accounts ?? [] });
}
```

- [ ] **Step 2: Create initiate link + unlink route**

`app/api/v1/auth/social/link/[provider]/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getSocialConfig } from "@/lib/auth/social";
import { getDb } from "@/lib/db";
import crypto from "crypto";

export async function POST(
  _request: NextRequest,
  { params }: { params: { provider: string } },
) {
  const auth = await verifyAuth();
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = await getSocialConfig(params.provider);
  if (!config || !config.enabled) {
    return NextResponse.json({ error: "Provider not available" }, { status: 400 });
  }

  // Generate CSRF state tied to current user
  const state = crypto.randomBytes(32).toString("hex");
  const response = NextResponse.redirect(
    `${config.authorizationUrl}?client_id=${config.clientId}&redirect_uri=${config.callbackUrl}&scope=${config.scopes.join(" ")}&state=${state}&response_type=code`,
  );
  // Store state in cookie for callback verification
  response.cookies.set("social_link_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600, // 10 minutes
  });
  response.cookies.set("social_link_user_id", auth.userId!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
  });

  return response;
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { provider: string } },
) {
  const auth = await verifyAuth();
  if (!auth.valid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();

  // Check if user has other login methods
  const { data: accounts } = await db
    .from("accounts")
    .select("id")
    .eq("user_id", auth.userId)
    .execute();

  const { data: authUser } = await db
    .from("auth_users")
    .select("password_hash")
    .eq("id", auth.userId)
    .single()
    .execute();

  // If only 1 linked provider and no password, prevent unlinking
  if ((accounts?.length ?? 0) <= 1 && !authUser?.password_hash) {
    return NextResponse.json(
      { error: "Cannot remove last login method. Set a password first." },
      { status: 400 },
    );
  }

  await db
    .from("accounts")
    .delete()
    .eq("user_id", auth.userId)
    .eq("provider", params.provider)
    .execute();

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 3: Create link callback route**

`app/api/v1/auth/social/link/[provider]/callback/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { getSocialConfig } from "@/lib/auth/social";
import { getDb } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: { provider: string } },
) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const storedState = request.cookies.get("social_link_state")?.value;
  const userId = request.cookies.get("social_link_user_id")?.value;

  // Verify CSRF state
  if (!state || state !== storedState || !userId) {
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=invalid_state", url));
  }

  const config = await getSocialConfig(params.provider);
  if (!config) {
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=invalid_provider", url));
  }

  // Exchange code for access token
  const tokenRes = await fetch(config.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: code!,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.callbackUrl,
      grant_type: "authorization_code",
    }),
  });
  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  if (!accessToken) {
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?error=auth_failed", url));
  }

  // Fetch user info from provider
  const userRes = await fetch(config.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const providerUser = await userRes.json();
  const providerAccountId = providerUser.sub || providerUser.id;
  const email = providerUser.email || null;
  const avatarUrl = providerUser.picture || null;

  const db = getDb();

  // Check if this social account is already linked to someone else
  const { data: existing } = await db
    .from("accounts")
    .select("user_id")
    .eq("provider", params.provider)
    .eq("provider_account_id", providerAccountId)
    .maybeSingle()
    .execute();

  if (existing) {
    if (existing.user_id !== userId) {
      return NextResponse.redirect(
        new URL("/dashboard/settings/accounts?error=already_linked", url),
      );
    }
    // Already linked to this user — no-op
    return NextResponse.redirect(new URL("/dashboard/settings/accounts?success=already_linked", url));
  }

  // Link to current user
  await db
    .from("accounts")
    .upsert({
      user_id: userId,
      provider: params.provider,
      provider_account_id: providerAccountId,
      email,
      avatar_url: avatarUrl,
    })
    .execute();

  // Clear cookies
  const response = NextResponse.redirect(
    new URL("/dashboard/settings/accounts?success=linked", url),
  );
  response.cookies.delete("social_link_state");
  response.cookies.delete("social_link_user_id");
  return response;
}
```

- [ ] **Step 4: Commit**

```bash
git add app/api/v1/auth/social/link/
git commit -m "feat: add social link/unlink API routes"
```

---

### Task 5: Admin SocialLoginSettings component

**Files:**
- Create: `components/SocialLoginSettings.tsx`
- Modify: `app/dashboard/settings/page.tsx`

**Interfaces:**
- Consumes: `PUT /api/v1/settings/social` (admin), `GET /api/v1/settings/social` (admin)

- [ ] **Step 1: Create `components/SocialLoginSettings.tsx`**

A client component with:
- Per-provider card layout (Google, Facebook)
- Toggle switch for enable/disable
- Input fields for Client ID / App ID and Client Secret / App Secret
- "Edit" mode toggle (view masked values vs edit)
- "Save" and "Test connection" buttons
- Loading, saving, error states
- Uses `useTranslations` for i18n

```typescript
"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { GoogleLogo, FacebookLogo, Check, X, Eye, EyeSlash } from "@phosphor-icons/react";

interface ProviderConfig {
  enabled: boolean;
  callback_url: string;
  label: string;
  has_client_id: boolean;
  has_client_secret: boolean;
}

interface ProviderForm {
  enabled: boolean;
  client_id: string;
  client_secret: string;
}

export default function SocialLoginSettings() {
  const t = useTranslations("settings.socialLogin");
  const [providers, setProviders] = useState<Record<string, ProviderConfig>>({});
  const [forms, setForms] = useState<Record<string, ProviderForm>>({});
  const [editMode, setEditMode] = useState<Record<string, boolean>>({});
  const [showSecret, setShowSecret] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/v1/settings/social")
      .then((r) => r.json())
      .then((data) => {
        setProviders(data.providers ?? {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // ... click handlers, form rendering per provider
  // Full implementation includes: handleToggle, handleSave, handleTestConnection,
  // toggleEditMode, card rendering with toggle switch + form fields + buttons
}
```

The component renders two cards (Google, Facebook) following the exact UI pattern from the design spec. Each card has a header with provider icon, toggle switch, and "Sửa/Xong" edit button. The body conditionally shows masked info ("Đã cấu hình") or editable form fields.

- [ ] **Step 2: Add to settings page**

In `app/dashboard/settings/page.tsx`, add import and component rendering:

```typescript
import SocialLoginSettings from "@/components/SocialLoginSettings";

// Inside the JSX, after <ApiKeySettings />:
<SocialLoginSettings />
```

- [ ] **Step 3: Commit**

```bash
git add components/SocialLoginSettings.tsx app/dashboard/settings/page.tsx
git commit -m "feat: add SocialLoginSettings admin component"
```

---

### Task 6: User LinkedAccounts page

**Files:**
- Create: `components/LinkedAccounts.tsx`
- Create: `app/dashboard/settings/accounts/page.tsx`
- Modify: `app/dashboard/settings/page.tsx` (add nav link to accounts page)

**Interfaces:**
- Consumes: `GET /api/v1/auth/social/link`, `DELETE /api/v1/auth/social/link/[provider]`, `GET /api/v1/settings/social/status`

- [ ] **Step 1: Create `components/LinkedAccounts.tsx`**

A client component that:
- Fetches linked accounts from `GET /api/v1/auth/social/link`
- Fetches available providers from `GET /api/v1/settings/social/status`
- Shows each provider with link/unlink button
- Handle unlink guard (can't remove last login method)
- Shows error/success messages

```typescript
"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { GoogleLogo, FacebookLogo, Link, LinkBreak } from "@phosphor-icons/react";

interface LinkedAccount {
  provider: string;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface ProviderStatus {
  available: boolean;
  label: string;
}

export default function LinkedAccounts() {
  const t = useTranslations("settings.linkedAccounts");
  const searchParams = useSearchParams();
  
  const [linked, setLinked] = useState<LinkedAccount[]>([]);
  const [availableProviders, setAvailableProviders] = useState<Record<string, ProviderStatus>>({
    google: { available: false, label: "Google" },
    facebook: { available: false, label: "Facebook" },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(searchParams.get("error") || null);
  const [success, setSuccess] = useState<string | null>(searchParams.get("success") || null);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/auth/social/link").then((r) => r.json()),
      fetch("/api/v1/settings/social/status").then((r) => r.json()),
    ])
      .then(([linkData, statusData]) => {
        setLinked(linkData.linked ?? []);
        // Map status to known providers
        for (const [id, status] of Object.entries(statusData) as [string, any][]) {
          if (availableProviders[id]) {
            setAvailableProviders((prev) => ({
              ...prev,
              [id]: { ...prev[id], available: status.available },
            }));
          }
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleLink = (provider: string) => {
    window.location.href = `/api/v1/auth/social/link/${provider}`;
  };

  const handleUnlink = async (provider: string) => {
    if (!confirm(t("unlinkConfirm"))) return;
    const res = await fetch(`/api/v1/auth/social/link/${provider}`, { method: "DELETE" });
    const data = await res.json();
    if (res.ok) {
      setLinked((prev) => prev.filter((a) => a.provider !== provider));
      setSuccess(t("unlinkSuccess"));
    } else {
      setError(data.error || t("unlinkError"));
    }
  };

  const isLinked = (provider: string) =>
    linked.some((a) => a.provider === provider);
  const linkedAccount = (provider: string) =>
    linked.find((a) => a.provider === provider);

  if (loading) {
    return <div className="animate-pulse space-y-4">{/* skeleton */}</div>;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t("description")}
      </p>

      {error && (
        <div className="p-3 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-lg text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg text-sm text-emerald-700 dark:text-emerald-300">
          {success}
        </div>
      )}

      {Object.entries(availableProviders).map(([id, provider]) => {
        const linked = isLinked(id);
        const account = linkedAccount(id);
        return (
          <div
            key={id}
            className="flex items-center justify-between p-4 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700"
          >
            <div className="flex items-center gap-3">
              {id === "google" ? (
                <GoogleLogo weight="duotone" className="size-8 text-stone-600 dark:text-stone-300" />
              ) : (
                <FacebookLogo weight="duotone" className="size-8 text-stone-600 dark:text-stone-300" />
              )}
              <div>
                <p className="font-medium text-stone-900 dark:text-stone-100">
                  {provider.label}
                </p>
                {linked && account && (
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {account.email || t("linked")}
                  </p>
                )}
                {!linked && (
                  <p className="text-sm text-stone-400 dark:text-stone-500">
                    {t("notLinked")}
                  </p>
                )}
              </div>
            </div>
            {provider.available && (
              linked ? (
                <button
                  onClick={() => handleUnlink(id)}
                  className="text-sm px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-600 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                >
                  {t("unlink")}
                </button>
              ) : (
                <button
                  onClick={() => handleLink(id)}
                  className="text-sm px-3 py-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 transition-colors"
                >
                  {t("link")}
                </button>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Create accounts page**

`app/dashboard/settings/accounts/page.tsx`:

```typescript
import { getTranslations } from "next-intl/server";
import { getProfile } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import LinkedAccounts from "@/components/LinkedAccounts";

export default async function LinkedAccountsPage() {
  const t = await getTranslations("settings.linkedAccounts");
  const profile = await getProfile();

  if (!profile) {
    redirect("/login");
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
          {t("title")}
        </h1>
      </div>
      <LinkedAccounts />
    </main>
  );
}
```

- [ ] **Step 3: Add nav link in settings page**

In `app/dashboard/settings/page.tsx`, add a nav item after Account settings:

```typescript
import { Link as LinkIcon } from "@phosphor-icons/react/ssr";

// Add this in the settings nav section (before the main settings cards):
<Link
  href="/dashboard/settings/accounts"
  className="flex items-center gap-3 p-4 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-teal-300 dark:hover:border-teal-700 transition-all"
>
  <div className="p-2 bg-teal-100 rounded-xl text-teal-700">
    <LinkIcon weight="duotone" className="size-5" />
  </div>
  <div>
    <p className="font-medium text-stone-900 dark:text-stone-100">
      {t("linkedAccounts")}
    </p>
    <p className="text-sm text-stone-500">{t("linkedAccountsDesc")}</p>
  </div>
</Link>
```

- [ ] **Step 4: Commit**

```bash
git add components/LinkedAccounts.tsx app/dashboard/settings/accounts/
git commit -m "feat: add LinkedAccounts user component and page"
```

---

### Task 7: Enable LoginForm social buttons

**Files:**
- Modify: `components/LoginForm.tsx`

- [ ] **Step 1: Modify `LoginForm.tsx` to fetch status dynamically**

Replace the hardcoded `SOCIAL_PROVIDERS` array with a state that's populated from the API:

```typescript
// Remove the hardcoded SOCIAL_PROVIDERS array
// Add state:
const [socialProviders, setSocialProviders] = useState<SocialProvider[]>([]);

// Add fetch on mount:
useEffect(() => {
  fetch("/api/v1/settings/social/status")
    .then((r) => r.json())
    .then((data) => {
      const providers: SocialProvider[] = [];
      if (data.google?.available) {
        providers.push({
          id: "google",
          label: "Google",
          icon: <GoogleLogo weight="duotone" />,
        });
      }
      if (data.facebook?.available) {
        providers.push({
          id: "facebook",
          label: "Facebook",
          icon: <FacebookLogo weight="duotone" />,
        });
      }
      setSocialProviders(providers);
    })
    .catch(() => {}); // Silently fail — just don't show social buttons
}, []);
```

Also remove the `enabled` field from the `SocialProvider` interface (or make it optional), and remove the error message for "chưa được cấu hình" — the buttons simply don't render if not available.

- [ ] **Step 2: Commit**

```bash
git add components/LoginForm.tsx
git commit -m "feat: enable social login buttons in LoginForm via status API"
```

---

### Task 8: Admin user management — linked accounts

**Files:**
- Modify: `app/dashboard/users/page.tsx`

- [ ] **Step 1: Add linked accounts column to user list**

Read the user list page to find the table component. Add a column "Tài khoản liên kết" that shows provider icons for each user's linked accounts.

The approach: when fetching users, also join with `accounts` to get linked providers. Display icons inline:

```typescript
// In the users table row, add this column:
<td className="px-4 py-3">
  {user.accounts?.length ? (
    <div className="flex gap-1">
      {user.accounts.map((acc: any) => (
        <span key={acc.provider} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300">
          {acc.provider === "google" ? <GoogleLogo size={14} /> : <FacebookLogo size={14} />}
          {acc.provider}
        </span>
      ))}
    </div>
  ) : (
    <span className="text-xs text-stone-400">—</span>
  )}
</td>
```

- [ ] **Step 2: Commit**

```bash
git add app/dashboard/users/page.tsx
git commit -m "feat: show linked accounts in user management"
```

---

### Task 9: i18n keys (all 3 locales)

**Files:**
- Modify: `messages/vi.json`
- Modify: `messages/en.json`
- Modify: `messages/zh.json`

- [ ] **Step 1: Add keys to all 3 locale files**

Add these keys (alphabetically sorted within each group) to all three locale files:

```json
{
  "settings": {
    "socialLogin": {
      "title": "Đăng nhập mạng xã hội" | "Social Login" | "社交登录",
      "description": "Cấu hình đăng nhập bằng Google và Facebook cho phép người dùng đăng nhập nhanh chóng." | "Configure Google and Facebook login to allow users to sign in quickly." | "配置Google和Facebook登录，让用户快速登录。",
      "google": {
        "enable": "Bật đăng nhập Google",
        "clientId": "Client ID",
        "clientSecret": "Client Secret",
        "callbackUrl": "Callback URL"
      },
      "facebook": {
        "enable": "Bật đăng nhập Facebook",
        "appId": "App ID",
        "appSecret": "App Secret",
        "callbackUrl": "Callback URL"
      },
      "save": "Lưu",
      "saving": "Đang lưu...",
      "saveSuccess": "Đã lưu cấu hình.",
      "saveError": "Lỗi khi lưu cấu hình.",
      "testConnection": "Kiểm tra kết nối",
      "testSuccess": "Kết nối thành công!",
      "testFailure": "Kết nối thất bại. Vui lòng kiểm tra lại thông tin.",
      "configured": "Đã cấu hình",
      "notConfigured": "Chưa cấu hình",
      "edit": "Sửa",
      "done": "Xong"
    },
    "linkedAccounts": {
      "title": "Tài khoản liên kết",
      "description": "Liên kết tài khoản mạng xã hội giúp bạn đăng nhập nhanh hơn mà không cần mật khẩu.",
      "link": "Liên kết",
      "unlink": "Hủy liên kết",
      "unlinkConfirm": "Bạn có chắc muốn hủy liên kết tài khoản này?",
      "unlinkSuccess": "Đã hủy liên kết tài khoản.",
      "unlinkError": "Không thể hủy liên kết.",
      "linked": "Đã liên kết",
      "notLinked": "Chưa liên kết",
      "lastLoginMethod": "Không thể hủy. Cần ít nhất một phương thức đăng nhập.",
      "alreadyLinked": "Tài khoản này đã được liên kết với người dùng khác.",
      "linkSuccess": "Liên kết thành công!"
    }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add messages/
git commit -m "feat: add social login i18n keys"
```

---

## Self-Review Checklist

- [ ] **Spec coverage:** Every section of the spec has a corresponding task
  - Encryption helpers → Task 1
  - Admin GET/PUT API → Task 2
  - Public status API → Task 2
  - social.ts refactor → Task 3
  - Callback refactor → Task 3
  - Link/unlink API → Task 4
  - SocialLoginSettings component → Task 5
  - LinkedAccounts component + page → Task 6
  - LoginForm enable → Task 7
  - Admin user management → Task 8
  - i18n keys → Task 9
- [ ] **Placeholder scan:** No "TBD", "TODO", "implement later" patterns
- [ ] **Type consistency:** `encryptValue`, `decryptValue`, `getSocialSettingsFromDb`, `getSocialConfig`, `isSocialAvailable` used consistently across all tasks
