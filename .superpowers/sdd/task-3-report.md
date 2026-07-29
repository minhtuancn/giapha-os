# Task 3 Report: Refactor social.ts + callback to use DB config

## Files Modified

| File | Action |
|------|--------|
| `lib/auth/social.ts` | Refactored completely to support DB settings + decryption and fall back to env variables. |
| `app/api/v1/auth/social/route.ts` | Modified to use async `getSocialConfig(provider)` instead of synchronous helper. |
| `app/api/v1/auth/social/callback/[provider]/route.ts` | Modified to fetch provider credentials from the decrypted DB config asynchronously. |

## Implementation Details

1. **`lib/auth/social.ts`**:
   - Swapped out old synchronous structure for `getSocialConfig(id)` which checks database first (`getSocialSettingsFromDb`), decrypts both `client_id` and `client_secret` using `decryptValue`, and falls back to environment variables.
   - Guarded decryption against missing properties (`providerSetting?.client_id && providerSetting?.client_secret`).
   - Exported `getSocialProviders` and `isSocialAvailable` as async functions.

2. **Routes Integration**:
   - `app/api/v1/auth/social/route.ts` awaits `getSocialConfig(providerId)` to build OAuth redirect URL dynamically.
   - `app/api/v1/auth/social/callback/[provider]/route.ts` awaits `getSocialConfig(providerId)` to exchange authorization code for credentials using values decrypted at runtime from PostgreSQL.
   - Resolved unused variable warnings (`name` and `redirectUrl`) from the callback route.

## Verification

- **`pnpm lint`**: 0 errors from the modified files (pre-existing lint errors/warnings in other parts of the monorepo only).
- **`npx tsc --noEmit`**: Typechecking succeeds for all production files, including the social auth codebase.

## Commit

`6cfdf29` — `feat: refactor social auth to read from DB config`
