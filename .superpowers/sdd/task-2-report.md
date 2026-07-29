# Task 2 Report: Admin Settings API + Public Status API

## Files Created

1. **`app/api/v1/settings/social/route.ts`**
   - `GET /api/v1/settings/social` — Admin-only, returns provider config without secrets (boolean `has_client_id`/`has_client_secret` instead)
   - `PUT /api/v1/settings/social` — Admin-only, accepts partial provider updates, encrypts `client_id`/`client_secret` via `encryptValue()`

2. **`app/api/v1/settings/social/status/route.ts`**
   - `GET /api/v1/settings/social/status` — Public, returns `{ google: { available: boolean }, facebook: { available: boolean } }` based on enabled + configured status

## Verification

- **`pnpm lint`**: 16 warnings/errors found — all pre-existing in other files. Zero new issues from these 2 files.
- **`npx tsc --noEmit`**: 1 pre-existing TS error in `e2e/check-sys-settings.spec.ts`. My code compiles clean.

## Self-Review

- **Deviation from brief**: The brief's code called `verifyAuth()` without arguments, but the function signature requires `request: NextRequest`. Fixed to pass `request`.
- **Deviation from brief**: Used `auth.profileRole !== "admin"` instead of `auth.userRole !== "admin"` to match the existing `app/api/v1/settings/route.ts` pattern (system-wide admin check, not family-role check).
- **No CORS headers**: Unlike the existing `settings/route.ts`, these routes don't include CORS headers or an `OPTIONS` handler. This matches the brief's code and is acceptable for internal API routes called by the Next.js client on the same origin. If cross-origin access is needed later, CORS should be added.
- **Defaults for unconfigured providers**: The public status route ensures `google` and `facebook` keys always exist (defaulting to `{ available: false }`).
- **No `decryptValue` import**: The admin GET route intentionally doesn't decrypt secrets — it exposes only `has_client_id`/`has_client_secret` booleans.

## Commit

`952f433` — `feat: add admin social settings API and public status endpoint`
