# Social Login Settings — Design Spec

**Date:** 2026-07-29
**Status:** Draft
**Author:** AI Agent

## Overview

Enable Google and Facebook OAuth login via admin settings UI, with user account linking/unlinking. The OAuth flow is already fully coded (`lib/auth/social.ts`, social routes, callback, `Account` model, `useSocialLogin` hook) but disabled via hardcoded `enabled: false` in `LoginForm.tsx`.

## Architecture

Use the existing `SystemSettings` table (key-JSON) to store provider configurations. Encrypt sensitive credentials (client_id, client_secret) with AES-256-GCM using `JWT_SECRET` as the encryption key.

```
LoginForm → GET /api/v1/settings/social/status → { google: {available:bool}, facebook: {available:bool} }
              ↓
Admin Settings → PUT /api/v1/settings/social → SystemSettings (encrypted)
              ↓
User Settings → POST/DELETE /api/v1/auth/social/link/{provider} → Account table
```

## 1. Data Layer

### SystemSettings Key: `social_login`

```json
{
  "providers": {
    "google": {
      "enabled": true,
      "client_id": "<AES-256-GCM encrypted>",
      "client_secret": "<AES-256-GCM encrypted>",
      "callback_url": "/api/v1/auth/social/callback/google",
      "label": "Google"
    },
    "facebook": {
      "enabled": false,
      "client_id": "<AES-256-GCM encrypted>",
      "client_secret": "<AES-256-GCM encrypted>",
      "callback_url": "/api/v1/auth/social/callback/facebook",
      "label": "Facebook"
    }
  }
}
```

### Encryption

- Algorithm: AES-256-GCM
- Key derived from `JWT_SECRET` (already exists, 64+ chars hex)
- Helper: `lib/auth/social-encryption.ts` — `encryptValue(text): string`, `decryptValue(encrypted): string`
- Each encryption generates unique IV + auth tag, stored alongside ciphertext
- Format: `iv:authTag:ciphertext` (all base64)

## 2. API Routes

| Route | Method | Purpose | Auth |
|-------|--------|---------|------|
| `/api/v1/settings/social` | GET | Get config (returns `{ providers: { google: { enabled, label, callback_url }, facebook: { ... } } }` — never returns secrets) | Admin |
| `/api/v1/settings/social` | PUT | Update config (accepts `{ providers: { google?: { enabled?, client_id?, client_secret? }, facebook?: { ... } } }`) | Admin |
| `/api/v1/settings/social/status` | GET | Public status for LoginForm: `{ google: { available: bool }, facebook: { available: bool } }` | Public |
| `/api/v1/auth/social/link` | GET | List linked providers for current user | User (Bearer) |
| `/api/v1/auth/social/link/[provider]` | POST | Initiate OAuth link flow for current user (redirect) | User (Bearer) |
| `/api/v1/auth/social/link/[provider]/callback` | GET | OAuth callback for linking (associate Account with current user) | Cookie (session) |
| `/api/v1/auth/social/link/[provider]` | DELETE | Unlink provider from current user | User (Bearer) |

### Link Callback Logic

1. Verify CSRF state (same as existing OAuth callback)
2. Exchange code for provider token
3. Fetch provider user info (sub/id, email, avatar)
4. Check if `Account` with `(provider, provider_account_id)` exists:
   - If exists AND belongs to current user → no-op, redirect back
   - If exists AND belongs to another user → error "Tài khoản này đã được liên kết với người dùng khác"
   - If not exists → create Account record linking to current user
5. Redirect to `/dashboard/settings/accounts` with success/error message

## 3. Admin UI: `SocialLoginSettings` Component

**File:** `components/SocialLoginSettings.tsx`
**Location in settings page:** After `ApiKeySettings`, before `NotificationSettings`

**Layout:**
- Per-provider card: Google, Facebook
- Each card has:
  - Toggle switch (enable/disable)
  - Input fields: Client ID / App ID, Client Secret / App Secret
  - Read-only Callback URL display
  - "Connect test" and "Save" buttons
- Summary status at top: "Google: Đã cấu hình ✓" / "Facebook: Chưa cấu hình"

**States:**
- Loading: skeleton placeholder
- Configured + enabled: switch on, inputs show "••••••••", "Edit" button shows/hides values
- Configured + disabled: switch off, inputs grayed
- Not configured: empty inputs, switch off
- Saving: spinner on Save button, disabled inputs
- Error: inline error message below the provider card
- Test success/failure: brief message under "Test connection" button

**Guard:** Admin-only (already enforced by `/dashboard/settings/page.tsx`)

## 4. User UI: `LinkedAccounts` Component

**File:** `components/LinkedAccounts.tsx`
**Page:** `app/dashboard/settings/accounts/page.tsx`

**Layout:**
- Section title "Tài khoản liên kết"
- Explanation text: "Liên kết tài khoản mạng xã hội giúp bạn đăng nhập nhanh hơn"
- Per-provider row:
  - Provider icon + name
  - If linked: email (from provider), "Hủy liên kết" button
  - If not linked: "Liên kết" button
- Only show providers that are enabled in SystemSettings

**Guard:**
- Cannot unlink if it's the user's only login method (no password set and no other linked providers)
- Show warning: "Cần ít nhất 1 phương thức đăng nhập"

## 5. Auth Flow Changes

### `lib/auth/social.ts`
- Add `getSocialConfig(provider: string): Promise<SocialProviderConfig>` function
- Reads from `SystemSettings` key `social_login`, decrypts credentials
- Falls back to env vars if DB config empty (for dev environments)
- Export `isSocialAvailable(provider): Promise<boolean>` used by status endpoint

### `components/LoginForm.tsx`
- Fetch `GET /api/v1/settings/social/status` on mount
- Remove hardcoded `enabled: false`
- Show/hide provider buttons based on response
- Keep existing redirect logic

### `app/api/v1/auth/social/callback/[provider]/route.ts`
- Replace `process.env.GOOGLE_CLIENT_ID` etc with `getSocialConfig(provider)`
- Keep all existing flow logic unchanged

## 6. Admin User Management

**File:** `app/dashboard/users/page.tsx` or related components

- In user list table, add "Liên kết" column showing provider icons (Google, Facebook) if user has linked accounts
- In user detail/edit modal, add "Tài khoản liên kết" section listing linked providers
- Admin can unlink a provider from any user

## 7. i18n Keys

~25 new keys per locale, organized under `settings.socialLogin.*` and `settings.linkedAccounts.*`:

```
settings.socialLogin.title
settings.socialLogin.description
settings.socialLogin.provider.google.label
settings.socialLogin.provider.google.enable
settings.socialLogin.provider.google.clientId
settings.socialLogin.provider.google.clientSecret
settings.socialLogin.provider.google.callbackUrl
settings.socialLogin.provider.facebook.label
settings.socialLogin.provider.facebook.enable
settings.socialLogin.provider.facebook.appId
settings.socialLogin.provider.facebook.appSecret
settings.socialLogin.provider.facebook.callbackUrl
settings.socialLogin.save
settings.socialLogin.testConnection
settings.socialLogin.testSuccess
settings.socialLogin.testFailure
settings.socialLogin.notConfigured
settings.linkedAccounts.title
settings.linkedAccounts.description
settings.linkedAccounts.link
settings.linkedAccounts.unlink
settings.linkedAccounts.linked
settings.linkedAccounts.notLinked
settings.linkedAccounts.lastLoginMethod
settings.linkedAccounts.alreadyLinked
settings.users.linkedAccounts
```

## 8. Implementation Order

1. Encryption helpers (`social-encryption.ts`)
2. API: social status + settings routes
3. Modify `lib/auth/social.ts` to read from DB
4. Modify callback route to use DB config
5. API: link/unlink routes
6. Admin `SocialLoginSettings` component
7. User `LinkedAccounts` component + page
8. `LoginForm.tsx` enable buttons
9. Admin user management — linked accounts column
10. i18n keys (all 3 locales)
