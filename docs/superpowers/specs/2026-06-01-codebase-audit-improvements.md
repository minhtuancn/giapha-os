# Codebase Audit & Improvement Plan

**Date:** 2026-06-01  
**Version:** v2.2.0-post-audit  
**Scope:** Logic errors, security vulnerabilities, architecture issues, test coverage

---

## Summary

The codebase audit found 20+ issues across 4 categories: logic errors, security, architecture, and testing. This document prioritizes fixes and proposes solutions.

---

## Priority Matrix

| ID | Category | Severity | Area | Effort |
|----|----------|----------|------|--------|
| S1 | Security | Critical | JWT_SECRET fallback | 5 min |
| S2 | Security | Critical | family_settings secret leak | 15 min |
| S3 | Security | Critical | CRON_SECRET missing auth | 5 min |
| S4 | Security | Major | ai_usage_events over-permissive policy | 30 min |
| S5 | Security | Major | Inconsistent auth DELETE vs PATCH | 15 min |
| C1 | Logic | Critical | apps/web kinshipHelpers copy outdated | 30 min |
| C2 | Logic | Critical | apps/web utils are copies not re-exports | 30 min |
| C3 | Logic | Critical | computeEvents ignores lunar_death fields | 2h |
| C4 | Logic | Critical | Dashboard not fetching lunar columns | 15 min |
| M4 | Logic | Major | nextSolarForLunar ignores leap months | 1h |
| M8 | Logic | Major | FamilyTree visited shared between siblings | 30 min |
| A1 | Architecture | Major | schema.sql missing 30 columns | 2h |
| A2 | Architecture | Major | 63 files diverged app/ vs apps/web/app/ | 8h |
| A3 | Architecture | Major | 33+ direct supabase.from() calls | 4h |
| A5 | Architecture | Major | FamilyTree visited set bug | 30 min |
| T1 | Testing | Major | 1/85 components tested | Ongoing |

---

## Section 1: Security Fixes

### S1 — JWT_SECRET Fallback
- **Current:** `process.env.JWT_SECRET || 'local-dev-secret-change-in-production'`
- **Fix:** Throw error if `JWT_SECRET` is not set in production, only allow fallback in development
- **File:** `app/middleware.ts:25`
- **Effort:** 5 minutes

### S2 — family_settings Exposes Secrets
- **Current:** API returns ALL family_settings to any authenticated user
- **Fix:** Filter out sensitive keys (`api_key_value`, `telegram_bot_token`, `resend_api_key`, `public_share_token`) or create a separate endpoint for public vs admin settings
- **Files:** `app/api/v1/settings/route.ts`, `docs/schema.sql`
- **Effort:** 15 minutes

### S3 — CRON_SECRET Missing = No Auth
- **Current:** `if (!cronSecret) return true` in purge-families
- **Fix:** Always require CRON_SECRET in production, return false when missing
- **File:** `app/api/cron/purge-families/route.ts`
- **Effort:** 5 minutes

### S4 — ai_usage_events RLS Policy
- **Current:** `WITH CHECK (true)` allows any authenticated user to insert with arbitrary user_id
- **Fix:** Change to `WITH CHECK (user_id = auth.uid())`
- **File:** `docs/schema.sql`, `docs/migrations/v2.2.0-ai-usage-events.sql`
- **Effort:** 30 minutes

---

## Section 2: Logic Fixes

### C1/C2 — apps/web Utils Sync
- **Current:** `apps/web/utils/` contains outdated copies of `kinshipHelpers.ts`, `eventHelpers.ts`, `treeHelpers.ts`
- **Fix:** Replace files with re-exports (same pattern as components consolidation)
- **Files:** `apps/web/utils/*.ts`
- **Effort:** 30 minutes

### C3 — computeEvents Lunar Death Dates
- **Current:** `computeEvents()` only uses solar death_month/death_day, ignores stored lunar data
- **Fix:** Update function signature to accept lunar fields; prefer stored lunar date for anniversary calculation
- **Files:** `utils/eventHelpers.ts`, `app/dashboard/page.tsx`, `app/api/cron/reminders/route.ts`
- **Effort:** 2 hours

### C4 — Dashboard Query Missing Lunar Columns
- **Current:** Dashboard persons query doesn't select `lunar_death_*` fields
- **Fix:** Add the 4 lunar columns to the select query
- **File:** `app/dashboard/page.tsx`
- **Effort:** 15 minutes

### M4 — Leap Month Handling
- **Current:** `nextSolarForLunar` doesn't distinguish leap months
- **Fix:** Pass `isLeapMonth` flag through event calculation
- **Files:** `utils/eventHelpers.ts`
- **Effort:** 1 hour

---

## Section 3: Architecture Fixes

### A1 — schema.sql Sync
- **Current:** Missing ~30 columns in persons table definition, missing 3 new tables
- **Fix:** Regenerate schema.sql from Prisma schema or add missing definitions
- **Effort:** 2 hours

### A2/A3 — Mirror Deduplication
- **Current:** apps/web and root have diverged significantly
- **Fix:**
  - Option A: Remove apps/web entirely (simplest, root is the primary)
  - Option B: Sync all files from root to apps/web
  - Option C: Set up proper monorepo with dependencies
- **Recommended:** Option A — remove apps/web duplicate
- **Effort:** 8 hours

---

## Section 4: Testing

### T1 — Component Test Coverage
- **Current:** Only 1/85 components tested
- **Target:** Add tests for critical components: FamilyTree, KinshipFinder, MemberForm, EventsList
- **Effort:** Ongoing

---

## Immediate Action Items (This Session)

1. Fix S1: JWT_SECRET hard fail in production
2. Fix S2: Filter sensitive family_settings keys
3. Fix S3: CRON_SECRET always required
4. Fix S5: Uniform auth on relationships endpoints
5. Fix C1/C2: Re-export apps/web utils from root
6. Fix C4: Add lunar columns to dashboard query
7. Fix A5: Fix FamilyTree visited set bug

---

## Future Improvements

1. Event helpers leap month support
2. Regenerate schema.sql
3. Evaluate apps/web removal
4. DatabaseAdapter migration for remaining 33 supabase.from() calls
5. Component test coverage expansion
