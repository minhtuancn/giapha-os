# Track C: AI Features — Design Spec

**Date:** 2026-07-16
**Scope:** C1 (AI Config UI) → C2 (Kinship Q&A Chat) → C3 (Duplicate Detection)
**Status:** Approved design, ready for implementation plan

---

## Context

Gia Phả OS already has AI chat logic in `utils/bot/aiClient.ts` (used by Telegram bots).
It reads config from `family_settings` table and stores history in `bot_conversations`.
Track C brings AI features into the **web dashboard**: a config UI (C1), a Q&A chat
modal (C2), and duplicate-member detection (C3).

Decisions confirmed with user:
- **C1:** Config stored in a **new `ai_configs` table with encryption**, **admin-only**,
  providers = OpenAI / Anthropic / OpenRouter + **custom OpenAI-compatible** (user types model + baseURL).
- **C2:** Chat UI is a **modal popup**, context built **per-user** (ancestors + immediate
  family of the viewing user), reuses `bot_conversations` for history.
- **C3:** Algorithm = **Levenshtein + Vietnamese phonetic (custom, no new dep)**,
  threshold **>= 0.85**.

---

## C1: AI Chat Configuration UI

### Goal
Let the family **admin** configure the AI provider (API key, model, base URL) for their
family. The dashboard chat (C2) and Telegram bot both read from this config.

### Data Model — new table `ai_configs`

```sql
CREATE TABLE ai_configs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id     UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  provider      TEXT NOT NULL DEFAULT 'openai',   -- openai | anthropic | openrouter | custom
  model         TEXT NOT NULL DEFAULT 'gpt-4o-mini',
  base_url      TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
  api_key_encrypted TEXT NOT NULL,                -- encrypted at rest
  api_key_hint  TEXT,                              -- last 4 chars for display, e.g. "....sk-1234"
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_by    UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (family_id)
);
```

**Encryption:** use Node `crypto` AES-256-GCM with `AI_CONFIG_SECRET` env var (fallback to
`JWT_SECRET`). Helper `utils/encryption.ts`:
- `encrypt(plain): string` → base64(iv + authTag + ciphertext)
- `decrypt(cipher): string`
Key derivation: `scrypt(SECRET, salt='ai-config', 32 bytes)`.

### API

- `GET /api/v1/ai/config` — return `{ provider, model, base_url, api_key_hint, is_active }`
  (never the raw key). Admin only.
- `PUT /api/v1/ai/config` — upsert config for family. Body:
  `{ provider, model, base_url, api_key, is_active }`. Admin only.
  - Encrypt `api_key`, store `api_key_hint = "...." + last4`.
  - If `api_key` is empty string, keep existing key (allow updating model/provider without re-entering key).
- `POST /api/v1/ai/config/test` — verify by calling the provider's `/chat/completions`
  with a tiny prompt ("hi") and `max_tokens: 5`. Returns `{ ok: true }` or `{ ok: false, error }`.
  Admin only.

### UI — `app/dashboard/settings/ai-chat/page.tsx`

- Server Component wrapper → loads config via API.
- Client form:
  - Provider select (openai / anthropic / openrouter / custom)
  - Model text input (with datalist suggestions per provider)
  - Base URL input (prefilled by provider, editable for custom)
  - API Key input (type=password, placeholder "••••••", show/hide toggle)
  - "Test connection" button → calls `POST /api/v1/ai/config/test`, shows ✓/✗
  - Save button → `PUT`, then refresh
- Reads/writes through `apiClient`.

### Files
- `apps/api/prisma/schema.prisma` — `AiConfig` model + migration
- `utils/encryption.ts` — AES-256-GCM helpers
- `app/api/v1/ai/config/route.ts` — GET + PUT
- `app/api/v1/ai/config/test/route.ts` — POST
- `app/dashboard/settings/ai-chat/page.tsx` — UI
- `__tests__/api/v1/ai/config.test.ts` — tests
- `__tests__/utils/encryption.test.ts` — encrypt/decrypt roundtrip

---

## C2: AI-Powered Kinship Q&A Chat

### Goal
A modal chat where any dashboard member asks natural-language questions about the family
tree; the AI answers using the family's data as context.

### API — `POST /api/v1/ai/chat`

- Auth: any authenticated member of the family.
- Body: `{ message: string, conversation_id?: string }`.
- Rate limit: 20 req/hour/user (free tier). Pro = unlimited (check `subscriptions` table or
  `family_settings` flag). Use existing `utils/bot/rateLimiter.ts`.
- Behavior:
  1. Load AI config via `getFamilyAIConfig(familyId)` → `{ apiKey, model, baseUrl }`.
     If none → 400 `{ error: "AI not configured" }`.
  2. Build system prompt with **per-user context**:
     - The viewing user (from `userId`) + their ancestors (walk `relationships` up) +
       immediate family (parents, siblings, spouse, children).
     - Format: `full_name (sinh YYYY, thế hệ N, giới tính)`.
  3. Load last 10 messages from `bot_conversations` (filter by `family_id` + `user_id`).
  4. Call provider `/chat/completions` (reuse `callAI` from `utils/bot/aiClient.ts`,
     export it).
  5. Store user + assistant messages in `bot_conversations` (add `family_id`, `user_id`
     columns — see migration).
- Response: `{ reply: string, conversation_id: string }`.

### UI — `components/AIChatModal.tsx`

- Triggered by a floating "AI" button (top-right of dashboard) OR header button.
- Modal: message list (scrollable) + input + send.
- Shows typing indicator while awaiting response.
- On open, optionally prefill context from current page (member being viewed).
- Uses `apiClient.post('/api/v1/ai/chat', { message })`.

### System Prompt (per-user context)

```
Bạn là trợ lý gia phả thông minh của dòng họ {familyName}.
Dưới đây là thông tin liên quan đến thành viên {viewerName}:

Tổ tiên:
- ...
Gia đình trực hệ:
- ...

Hãy trả lời câu hỏi của người dùng bằng tiếng Việt, ngắn gọn, dựa trên dữ liệu trên.
Nếu không có thông tin, hãy nói rõ bạn không có dữ liệu đó.
```

### Files
- `app/api/v1/ai/chat/route.ts` — POST
- `utils/bot/aiClient.ts` — export `callAI`, add `getFamilyAIConfig(familyId)`
- `components/AIChatModal.tsx` — UI
- Wire button into `DashboardHeader.tsx`
- Migration: add `family_id`, `user_id` to `bot_conversations`
- `__tests__/api/v1/ai/chat.test.ts` — tests

---

## C3: Duplicate Detection with Fuzzy Matching

### Goal
Detect likely-duplicate members (same person entered twice) using name + birth year +
gender similarity.

### Algorithm — `utils/fuzzyMatch.ts`

```typescript
export function levenshtein(a: string, b: string): number
export function vietnameseMetaphone(s: string): string   // phonetic key
export function nameSimilarity(a: string, b: string): number  // 0..1
export function calculateSimilarity(p1, p2): {
  score: number;          // 0..1
  reasons: string[];      // e.g. ["name 0.92", "same birth_year", "same gender"]
}
```

`calculateSimilarity`:
- Normalize names (lowercase, strip diacritics, trim).
- `nameSim` = Levenshtein-based (1 - dist/maxLen), boosted +0.3 if metaphones match.
- `yearSim` = 1 if both null or equal, 0.5 if differ by ≤2, else 0.
- `genderSim` = 1 if equal or either null, else 0.
- Weighted: `score = 0.6*nameSim + 0.25*yearSim + 0.15*genderSim`.
- Return `score` + human-readable reasons.

### API — `POST /api/v1/persons/find-duplicates`

- Auth: admin/editor.
- Body (optional): `{ threshold?: number }` (default 0.85), `{ limit?: number }` (default 200).
- Logic:
  1. Fetch all persons for family (id, full_name, birth_year, gender, generation).
  2. Pairwise compare (O(n²), n capped at limit). For each pair with `score >= threshold`
     and `score < 1.0` (exclude exact-self), add to candidates.
  3. Return `{ candidates: [{ a: Person, b: Person, score, reasons }] }` sorted desc.
- Cap compare set at 500 to avoid timeout; if family larger, scan most-recent 500.

### UI — Members page

- "Tìm trùng lặp" button in `app/dashboard/members/page.tsx` toolbar.
- On click → `POST /api/v1/persons/find-duplicates`, open a results modal:
  - List of candidate pairs with confidence bar (score %) + reasons.
  - Each pair has "Gộp" (merge) / "Bỏ qua" actions (merge = call existing merge endpoint
    or admin action; out of scope to build merge now — just flag).
- Reuse `components/DuplicateResultsModal.tsx`.

### Files
- `utils/fuzzyMatch.ts` — algorithm
- `app/api/v1/persons/find-duplicates/route.ts` — POST
- `components/DuplicateResultsModal.tsx` — UI
- Wire button into `app/dashboard/members/page.tsx`
- `__tests__/utils/fuzzyMatch.test.ts` — unit tests
- `__tests__/api/v1/persons/find-duplicates.test.ts` — API tests

---

## Security Notes

- API keys encrypted at rest (AES-256-GCM), never returned by GET.
- C1 endpoints admin-only; C2 chat member-only but reads family-scoped config.
- C3 admin/editor only.
- Rate limit on C2 chat to prevent abuse.
- `AI_CONFIG_SECRET` must be set in production (fail closed if missing).

## Testing

- Unit: `encryption.ts` roundtrip, `fuzzyMatch.ts` similarity scores.
- API: C1 GET/PUT/test (auth + encrypt + test-call mock), C2 chat (context build + rate
  limit + missing-config), C3 find-duplicates (threshold + reasons).
- UI: not unit-tested (manual e2e acceptable), but components lint-clean.

## Out of Scope (this cycle)

- Actual merge/dedupe action (C3 only flags).
- Streaming chat responses (C2 returns full reply).
- Multi-provider response normalization beyond OpenAI-compatible format.
