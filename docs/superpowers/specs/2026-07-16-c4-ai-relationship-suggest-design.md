# C4: AI Relationship Suggest — Design Spec

**Date:** 2026-07-16
**Scope:** AI-powered relationship suggestion between two selected persons
**Depends on:** C1 (AI config), utils/kinshipHelpers.ts

---

## Goal

Admin/Editor selects two persons from dropdowns. The system computes the canonical
kinship relationship using existing `utils/kinshipHelpers.ts` logic, then uses the
family's configured AI to write a natural-language explanation (Vietnamese) of that
relationship. Displayed on a dedicated dashboard page.

## User Flow

1. Admin/Editor navigates to `Dashboard → AI → Gợi ý quan hệ` (new page).
2. Selects Person A and Person B from dropdowns (populated from family persons).
3. Clicks "Gợi ý quan hệ".
4. System shows:
   - Canonical relationship badge (e.g., "Anh em ruột", "Chú - cháu")
   - AI-generated natural explanation (Vietnamese prose)

## Architecture

### API: `POST /api/v1/ai/suggest-relationship`

- **Auth:** admin/editor, family-scoped (reuse `verifyAuth`).
- **Body:** `{ personAId: string, personBId: string }`
- **Logic:**
  1. Validate both IDs present.
  2. Fetch both persons from `persons` table (family-scoped). 404 if missing or wrong family.
  3. Compute canonical relationship via `utils/kinshipHelpers.ts` (find path A→B).
  4. Build system prompt with: person A name, person B name, canonical relationship,
     generation difference.
  5. Call `callAI()` with `getFamilyAIConfig(familyId)`.
  6. Return `{ relationship: string, explanation: string }`.
- **Errors:** 401 (unauth), 403 (not admin/editor), 400 (missing IDs / no family),
  404 (person not found), 400 (AI not configured), 429 (rate limit), 500 (internal).

### UI: `app/dashboard/ai-relationship/page.tsx`

- Server Component shell, client inner for dropdowns + fetch.
- Two `<select>` populated from `GET /api/v1/persons` (family-scoped).
- "Gợi ý quan hệ" button → `POST /api/v1/ai/suggest-relationship`.
- Result card: relationship badge + explanation text.
- Loading + error states.

### Reuse

- `utils/bot/aiClient.ts` — `callAI`, `getFamilyAIConfig` (from C1)
- `utils/kinshipHelpers.ts` — canonical relationship computation
- `utils/encryption.ts` — config decryption (from C1)
- Rate limiter — reuse `utils/bot/rateLimiter.ts` (same as C2)

## Files

| File | Purpose |
|------|---------|
| `app/api/v1/ai/suggest-relationship/route.ts` | POST endpoint |
| `app/dashboard/ai-relationship/page.tsx` | UI page |
| `__tests__/api/v1/ai/suggest-relationship.test.ts` | API tests |
| `messages/{vi,en,zh}.json` | `aiRelationship` i18n keys |

## Security

- Admin/editor only (same as C3).
- Family-scoped: persons must belong to requester's family.
- AI config read via `getFamilyAIConfig` (decrypted at runtime, never returned).
- Rate limit to prevent abuse (reuse C2 limiter).

## Testing

- API: auth guard (401/403/400), missing config (400), invalid person (404),
  valid suggestion (200 + relationship + explanation).
- Kinship calc: verify `utils/kinshipHelpers.ts` path resolution for sibling/parent/grandparent.

## Out of Scope

- Auto-suggest on person add (deferred).
- Bulk tree consistency check (deferred).
- Streaming responses (full reply returned).
