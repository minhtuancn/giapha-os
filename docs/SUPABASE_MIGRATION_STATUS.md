# Supabase → DatabaseAdapter Migration Status

Migrated from direct `supabase.from()` / `createClient()` calls to `getDb()` / `DatabaseAdapter` pattern.

## ✅ Migrated (5 files)

| File | Changes |
|------|---------|
| `utils/bot/rateLimiter.ts` | Replaced `createClient` + `getServiceSupabase()` with `getDb()`. Added `.execute()` to update. |
| `utils/bot/aiClient.ts` | Replaced `SupabaseClient` param with `getDb()` internally. Removed `supabase` param from `handleAIChat`. Added `.execute()` to all queries. |
| `app/api/telegram/webhook/[branchId]/route.ts` | Replaced `createClient` + `getServiceSupabase()` with `getDb()`. Added `.execute()`. Removed `supabase` arg from `handleAIChat`. |
| `app/api/zalo/webhook/route.ts` | Replaced `createClient` + `getServiceSupabase()` with `getDb()`. Added `.execute()`. Removed `supabase` arg from `handleAIChat`. |
| `utils/supabase/queries.ts` | Already partially migrated. Updated obsolete comment. `getSupabase` kept for auth operations. |

## ❌ NOT Migrated (3 files)

| File | Reason |
|------|--------|
| `app/memorial/[id]/page.tsx` | Uses anon key for public access; `getDb()` uses service role key (would bypass RLS on public page) |
| `components/MemberDetailModal.tsx` | Client component with user auth session; `getDb()` creates server-only service-role client |
| `lib/storage/client.ts` | Uses Supabase Storage API (`upload`, `delete`, `getPublicUrl`); DatabaseAdapter has no storage methods |

## Remaining `@supabase/supabase-js` imports (kept intentionally)

These are infrastructure files that cannot use DatabaseAdapter:

- `utils/supabase/client.ts` — Browser client factory (needed by client components)
- `utils/supabase/server.ts` — Server client factory (needed by `getSupabase` for auth)
- `utils/supabase/api.ts` — Service role client factory (used by `SupabaseAdapter` internally)
- `utils/supabase/public.ts` — Anon key client factory (used by memorial page)
- `scripts/seed-admin-units.ts` — Migration/seed script (not part of app code)
