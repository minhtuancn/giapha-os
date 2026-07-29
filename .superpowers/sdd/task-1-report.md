# Task 1 Report: Encryption helpers + DB config layer

## Files Created/Modified

| File | Action |
|------|--------|
| `lib/auth/social-encryption.ts` | Created (101 lines) |
| `types/index.ts` | Modified (added social_login types) |

## Implementation Details

### 1. Types (`types/index.ts`)
- Added `social_login` optional field to `SystemSettingsConfig` with provider config structure
- Exported `SocialProviderSetting` — per-provider config (enabled, client_id, client_secret, callback_url, label)
- Exported `SocialLoginConfig` — `Record<string, SocialProviderSetting>`
- Exported `PublicProviderStatus` — `{ available: boolean }`

### 2. Encryption helpers (`lib/auth/social-encryption.ts`)
- `encryptValue(plaintext: string): Promise<string>` — AES-256-GCM encrypt, returns `iv:authTag:ciphertext` (base64)
- `decryptValue(encrypted: string): Promise<string>` — reverse of encryptValue
- Key derived from `JWT_SECRET` env var (first 32 bytes), requires >= 32 chars
- Uses Web Crypto API (`crypto.subtle`), `Buffer` for base64 encoding

### 3. DB helpers (`lib/auth/social-encryption.ts`)
- `getSocialSettingsFromDb()` — reads `SystemSettings` by key `"social_login"`
- `saveSocialSettingsToDb(config)` — upserts with `{ onConflict: "key" }` as per plan correction

## Verification

- `pnpm lint` — all 5 errors and 11 warnings are pre-existing (none from my files)

## Self-review

- Exports are at function declarations (not separate export statements)
- `getEncryptionKey` removes the unused `keyData` line from the brief's pseudo-code
- `onConflict: "key"` added to upsert as specified in plan correction
- No dead code or unused variables
- Follows existing codebase patterns (same import path `@/lib/db`, same DB adapter pattern)

## Concerns

None.

## Status

DONE
