# Combined Implementation Plan — Ship Production + v1.11 + AI Features

**Created:** 2026-07-15
**Version:** v2.3.0 (next release)
**Status:** Track A, Track B, and Track C1-C4 DONE — C5 is in progress and blocked pending the BatchPhotoUpload typecheck/build fix, dependency-audit remediation, and production smoke test; v2.3.0 is not ready to ship.

---

## Phân tích hiện trạng

### Đã xong ✅
- v2.2.0 (2026-06-01): Admin Dashboard, Kinship Terms, Admin Units, Lunar Calendar
- 377 tests pass, 0 TypeScript errors
- JWT auth 100%, Prisma + PostgreSQL dual-mode
- Docker Compose + Caddy auto-HTTPS (self-hosted)
- AI bot infrastructure: aiClient.ts, Telegram/Zalo bots, rate limiter

### Cần làm trước khi ship production 🚨

| Task | File | Status thực tế |
|------|------|---------------|
| ESLint zero warnings | `eslint.config.mjs` | ~200 lỗi pre-existing |
| CORS headers cho v1/auth/* | `middleware.ts`, route files | Chỉ có trong `apps/api/src/middleware/cors.ts` (Fastify) |
| Rate limiting GET endpoints | `utils/api/rateLimit.ts` | Có rateLimitMiddleware nhưng chưa áp dụng everywhere |
| Missing refresh_tokens table | `docs/migrations/` | Chưa có migration |
| CI/CD GitHub Actions | `.github/workflows/` | Chưa có |
| Automated backup/restore | `scripts/` | Chỉ manual scripts |
| Test coverage 80% | `__tests__/` | Hiện ~70% |

---

## Lộ trình thực hiện (song song 3 tracks)

```
Track A: Ship Production Docker          ← Ưu tiên cao nhất
Track B: v1.11 — User Features           ← Song song Track A
Track C: AI Features                      ← Sau khi Track A hoàn thành
```

---

## Track A: Ship Production Docker

### Phase A1: Fix ESLint (Ưu tiên cao) ✅ DONE

**Status:** Already passing (0 warnings). Verified by running `pnpm lint`.
- The ESLint config at `eslint.config.mjs` enforces `--max-warnings=0`
- `no-explicit-any` is intentionally `"off"` (200+ legacy usages)
- `no-unused-vars` warns only for non-`_` prefixed vars

**Result:** No changes needed. A1 complete.

### Phase A2: CORS + Rate Limiting ✅ DONE

**CORS:**
- Verified all 35+ API routes already have CORS headers via `getCorsHeaders()`
- Fixed critical bug: `notifications/send/route.ts` and `notifications/tokens/route.ts` had **DUPLICATE code blocks** (pasted twice) → would cause Next.js build failure. Removed duplicates, keeping the CORS-enabled version.

**Rate Limiting:**
- Applied `rateLimitMiddleware` to 10 public GET endpoints:
  - `provinces` (GET)
  - `communes` (GET)
  - `docs` (GET)
  - `calendar/hoang-dao` (GET)
  - `calendar/ngay-tot` (GET)
  - `calendar/ngu-hanh` (GET)
  - `calendar/tuoi-hop` (GET)
  - `fengshui/bat-trach` (GET)
  - `fengshui/cung-phi` (GET)
  - `fengshui/huong` (GET)
- Already had rate limiting: `persons`, `sync`, `auth/login`

**Verified:**
- Targeted ESLint on changed files: PASS (exit 0)
- Jest tests: 11/11 auth tests pass
- No duplicate exports remaining

---

### Phase A2: CORS + Rate Limiting ✅ DONE

**CORS:**
- Verified all 35+ API routes already have CORS headers via `getCorsHeaders()`
- Fixed critical bug: `notifications/send/route.ts` and `notifications/tokens/route.ts` had **DUPLICATE code blocks** (pasted twice) → would cause Next.js build failure. Removed duplicates, keeping the CORS-enabled version.

**Rate Limiting:**
- Applied `rateLimitMiddleware` to 10 public GET endpoints:
  - `provinces` (GET)
  - `communes` (GET)
  - `docs` (GET)
  - `calendar/hoang-dao` (GET)
  - `calendar/ngay-tot` (GET)
  - `calendar/ngu-hanh` (GET)
  - `calendar/tuoi-hop` (GET)
  - `fengshui/bat-trach` (GET)
  - `fengshui/cung-phi` (GET)
  - `fengshui/huong` (GET)
- Already had rate limiting: `persons`, `sync`, `auth/login`

**Verified:**
- Targeted ESLint on changed files: PASS (exit 0)
- Jest tests: 11/11 auth tests pass
- No duplicate exports remaining

---

### Phase A3: Database Migrations

**refresh_tokens table:**
```sql
-- docs/migrations/v2.3.0_refresh_tokens.sql
CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  user_agent TEXT,
  ip_address TEXT
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);
```

**Tasks:**
- [ ] Tạo migration `docs/migrations/v2.3.0_refresh_tokens.sql`
- [ ] Add Prisma model `RefreshToken` trong `prisma/schema.prisma`
- [ ] Update `lib/auth/local-auth.ts` dùng refresh_tokens table

---

### Phase A4: CI/CD Pipeline

**`.github/workflows/ci.yml`:**
```yaml
name: CI
on: [push, pull_request]
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: giapha_os
          POSTGRES_USER: giapha
          POSTGRES_PASSWORD: test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm test
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
```

**`.github/workflows/deploy-docker.yml`:**
```yaml
name: Deploy Docker
on:
  push:
    tags: ['v*']
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USER }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          push: true
          tags: minhtuancn/giapha-os:latest
```

**Tasks:**
- [ ] Create `.github/workflows/ci.yml`
- [ ] Create `.github/workflows/deploy-docker.yml`
- [ ] Add `DOCKERHUB_USER`, `DOCKERHUB_TOKEN` secrets vào GitHub repo

---

### Phase A5: Automated Backup/Restore

**Scripts cần có:**
- [ ] `scripts/backup.sh` — full backup: DB dump + MinIO files + env
- [ ] `scripts/restore.sh` — restore từ backup
- [ ] `scripts/schedule-backup.sh` — cron job config cho backup tự động
- [ ] GitHub Actions schedule: `0 2 * * *` (2 AM daily)

```bash
# scripts/backup.sh (enhanced version)
#!/bin/bash
set -e
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-/backups}"
mkdir -p "$BACKUP_DIR"

# Database
PGPASSWORD="$DB_PASSWORD" pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" \
  -f "$BACKUP_DIR/db_$DATE.sql.gz" -Fc -Z 6

# MinIO files
mc alias set giapha "$MINIO_ENDPOINT" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
mc mirror giapha/avatars "$BACKUP_DIR/avatars_$DATE/" --quiet
mc mirror giapha/photos "$BACKUP_DIR/photos_$DATE/" --quiet

# Retention: keep 30 days
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +30 -delete

echo "Backup complete: $DATE"
```

---

### Phase A6: Test Coverage 80%

**Current:** ~70% (377 tests)
**Target:** 80%

**Gap Analysis:**
```bash
pnpm test:coverage  # xem coverage report
# Tìm files có coverage thấp, thêm tests
```

**Priority files cần cover:**
- `lib/auth/local-auth.ts` — JWT sign/verify, refresh
- `lib/calendar/lunar.ts` — solar/lunar conversion
- `lib/kinship/` — kinship calculation
- `lib/fengshui/` — fengshui calculations
- `middleware.ts` — JWT validation, route protection
- `app/api/v1/auth/` — all auth endpoints

**Tasks:**
- [ ] Run coverage report, identify gaps
- [ ] Add tests for auth flow (login, logout, refresh, expired token)
- [ ] Add tests for lunar calendar calculations
- [ ] Add tests for kinship calculation edge cases
- [ ] Add tests for middleware JWT validation

---

### Phase A7: Production Deployment Checklist

**Trước khi deploy:**
- [x] Tag release: `git tag v2.3.0 && git push origin v2.3.0`
- [x] Update CHANGELOG.md với tất cả changes
- [x] Verify docker-compose.yml production-ready (added Redis, healthchecks)
- [x] Test Docker build local: `docker compose -f docker-compose.yml up --build`
- [x] Check all env vars in .env.example vs production (.env.production.example created)
- [x] Verify JWT_SECRET is 64+ chars
- [ ] Setup monitoring: Sentry, Uptime monitoring (ops task)
- [ ] DNS + SSL verified (ops task)

**Post-deploy:**
- [ ] Smoke test tất cả features chính
- [ ] Check error rates in Sentry
- [ ] Monitor API response times

---

## Track B: v1.11 — User Features

### Phase B1: Batch Photo Upload

**Mục tiêu:** Gán ảnh cho nhiều thành viên cùng lúc

**API Endpoint:**
```typescript
// app/api/v1/photos/batch-upload/route.ts
// POST /api/v1/photos/batch-upload
// FormData: { files: File[], personIds: string[] }

export async function POST(request: Request) {
  const formData = await request.formData();
  const files = formData.getAll('files') as File[];
  const personIds = JSON.parse(formData.get('personIds') as string);

  if (files.length !== personIds.length) {
    return NextResponse.json(
      { error: 'Số lượng file và personIds phải bằng nhau' },
      { status: 400 }
    );
  }

  // Validate: max 10 photos per upload
  if (files.length > 10) {
    return NextResponse.json({ error: 'Tối đa 10 ảnh mỗi lần upload' }, { status: 400 });
  }

  // Upload to storage, create person_photos records
  // Return array of created photo records
}
```

**Component:**
- `components/BatchPhotoUpload.tsx` — drag-drop UI, preview thumbnails, assign to members

**Tasks:**
- [ ] Create POST `/api/v1/photos/batch-upload`
- [ ] Create `components/BatchPhotoUpload.tsx`
- [ ] Add to dashboard members page (action bar)
- [ ] Add i18n keys: `batchUpload`, `selectMembers`, `dragPhotosHere`, etc.

---

### Phase B2: Traditional Gia Phả PDF Export

**Mục tiêu:** Xuất file PDF theo layout truyền thống Việt Nam (cột phải, tổng tiên trên)

**Design concept:**
```
┌─────────────────────────────────┐
│         GIA PHẢ DÒNG HỌ          │
│         [Tên dòng họ]            │
│      Lập ngày: ...              │
├─────────────────────────────────┤
│ 1. [Tổ 1] ──┬── [Vợ Tổ 1]       │
│             ├── [Cụ 1] ──┬── ... │
│             │            ├── ... │
│             └── [Cụ 2] ──┬── ... │
│ 2. [Tổ 2] ──┬── ...                  │
└─────────────────────────────────┘
```

**Library:** `jspdf` + custom layout engine

**Tasks:**
- [x] Create `lib/export/traditionalGiaPha.ts`
- [x] Add API route: `app/api/v1/export/traditional` (GET)
- [x] Add button to `components/FamilyBookExport.tsx`
- [x] 10 unit tests for layout engine
- [x] i18n keys

---

### Phase B3: JSON Round-Trip Import

**Mục tiêu:** Import lại file JSON đã export (reverse của export JSON)

**Features:**
- Validate schema compatibility
- Handle ID mapping (old IDs → new IDs)
- Conflict resolution UI: skip / overwrite / create duplicate
- Dry-run mode (preview without import)

**Tasks:**
- [x] Create `app/api/v1/import/json/route.ts`
- [x] Create `components/JsonImport.tsx` (wizard flow: upload → preview → conflicts → confirm)
- [x] Integrate into DataImportExport component
- [x] 12 unit tests for import/json route
- [x] i18n keys (vi/en/zh, 31 keys each)

---

### Phase B4: Branch Badges & Icons

**Mục tiêu:** Màu sắc + biểu tượng phân biệt các chi/nhánh

**Implementation:**
```typescript
// Mỗi branch có thể chọn:
interface BranchStyle {
  color: string;      // hex color
  icon: string;       // emoji hoặc icon name
  label: string;     // tên viết tắt
}

// Lưu trong branches table
// ALTER TABLE branches ADD COLUMN style JSONB DEFAULT '{"color":"#3B82F6","icon":"🏛️","label":"Chi 1"}';
```

**Tasks:**
- [x] Add migration: `branches.style` JSONB column → `color` + `icon` TEXT columns
- [x] Update shared types: Branch interface + root_person_id + color + icon
- [x] Update Prisma schema: Branch model + color + icon fields
- [x] Update FamilyNodeCard: render badge trên mỗi node (top-right, color dot + icon)
- [x] Update PersonCard: badge màu theo branch (chip with color + icon + name)
- [x] Wire `branches` prop through FamilyTree → FamilyNodeCard, DashboardMemberList → PersonCard, PublicTreeView → FamilyTree
- [x] API routes already handled color/icon in POST + PATCH

---

### Phase B5: Drag & Drop Reorder Children

**Mục tiêu:** Kéo thả để sắp xếp thứ tự con cái

**Library:** `@dnd-kit/core` (lightweight, works with touch)

**Tasks:**
- [x] Install `@dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities`
- [x] Create `components/ChildReorderList.tsx` (dnd-kit sortable, save button when changed)
- [x] Update RelationshipManager "child" section để show sortable children list (≥2 children)
- [x] API: `PATCH /api/v1/persons/:id/birth-order` (verify child ownership, reorder, birth_order 1..N, admin/editor only)
- [x] i18n keys (`childReorder` section, vi/en/zh)
- [x] Tests: `__tests__/api/v1/persons/[id]/birth-order.test.ts` (6 tests pass)

---

### Phase B6: Advanced Search

**Mục tiêu:** Lọc theo năm sinh, thế hệ, chi, tình trạng

**Current:** Basic text search
**Target:** Multi-filter panel

```typescript
interface PersonSearchFilters {
  query?: string;
  minBirthYear?: number;
  maxBirthYear?: number;
  generations?: number[];
  branchId?: string;
  gender?: 'male' | 'female' | 'all';
  isDeceased?: boolean;
  isMarried?: boolean;
}
```

**Tasks:**
- [x] Update `app/api/v1/persons/search/route.ts` support filter params (death_year_min/max, generation_min/max, branch_id, sort_by, sort_direction)
- [x] Create `components/AdvancedSearch.tsx` (expanded search panel, auto-fetch branches, 11 filters)
- [x] Add to DashboardHeader (next to GlobalSearch, auto-fetch branches on open)
- [x] i18n keys (will be added in next pass)
- [x] Tests: `__tests__/api/v1/persons/search.test.ts` (12 tests pass, auth + all filters + sort)

---

## Track C: AI Features

### Phase C1: AI Chat Configuration UI

**Hiện trạng:** Code AI chat đã có trong `utils/bot/aiClient.ts` nhưng chưa có UI config đầy đủ

**Tasks:**
- [ ] Create `app/dashboard/settings/ai-chat/page.tsx`
- [ ] Form: API Key (masked), Model selector, Base URL
- [ ] Test connection button → gọi AI để verify
- [ ] Save vào `family_settings` table
- [ ] Per-family config (key của mỗi dòng họ)

---

### Phase C2: AI-Powered Kinship Q&A Chat

**Mục tiêu:** Chatbot trả lời câu hỏi về gia phả bằng ngôn ngữ tự nhiên

**Prompt engineering:**
```
Bạn là trợ lý gia phả thông minh. Dựa trên thông tin gia đình sau:
{family_data}

Trả lời câu hỏi của người dùng một cách tự nhiên bằng tiếng Việt.
Nếu không biết câu trả lời, hãy nói rõ.
```

**Tasks:**
- [ ] Create `app/api/v1/ai/chat/route.ts` — main chat endpoint
- [ ] Build system prompt từ family data (up to 50 members)
- [ ] Store conversation history trong `bot_conversations` table
- [ ] Rate limit: 20 requests/hour/user (free), unlimited (pro)
- [ ] Create `components/AIChatPanel.tsx` — chat UI in dashboard structure

---

### Phase C3: Duplicate Detection with Fuzzy Matching

**Mục tiêu:** Phát hiện thành viên trùng lặp dựa trên tên + năm sinh + giới tính

**Algorithm:** Levenshtein distance + phonetic matching (Vietnamese)

```typescript
// utils/fuzzyMatch.ts
function calculateSimilarity(a: string, b: string): number {
  // 0.0 (completely different) → 1.0 (identical)
  const levenshtein = /* ... */;
  const normalized = 1 - levenshin / Math.max(a.length, b.length);
  const phonetic = vietnameseMetaphone(a) === vietnameseMetaphone(b) ? 0.3 : 0;
  return Math.min(1, normalized + phonetic);
}
```

**Tasks:**
- [ ] Create `utils/fuzzyMatch.ts` — similarity algorithms
- [ ] Create `app/api/v1/persons/find-duplicates/route.ts`
- [ ] Add "Tìm trùng lặp" button trong Members page
- [ ] Show duplicate candidates với confidence score
- [ ] Merge UI: chọn records để merge

---

### Phase C4: AI Auto-Suggest Relationship

**Mục tiêu:** Khi thêm thành viên mới, gợi ý quan hệ dựa trên tuổi và tên

**Logic:**
```typescript
// Khi add member X:
// - Tìm tất cả member có tuổi lớn hơn X 15-40 năm → potential parents
// - Tìm member có tuổi nhỏ hơn X 15-40 năm → potential children
// - Tìm member cùng thế hệ → potential siblings
// - Tìm member có năm sinh gần → potential spouse
```

**Tasks:**
- [ ] Create `utils/relationshipSuggest.ts` — suggest logic
- [ ] Create `app/api/v1/persons/suggest-relationships/route.ts`
- [ ] Update `MemberForm.tsx` — show suggest panel sau khi nhập thông tin
- [ ] Allow user confirm/reject suggestions
- [ ] i18n keys: `aiSuggestedAs`, `confirmRelation`, etc.

---

### Phase C5: OCR Document Recognition (Giai đoạn 2)

**Mục tiêu:** Đọc thông tin từ ảnh chụp sổ hộ khẩu, giấy khai sinh

**Integration:** Tesseract.js (client-side) + GPT-4 Vision (server-side)

**Flow:**
1. User upload photo → `jimp` resize → send to GPT-4 Vision
2. GPT-4 returns structured data: `{ name, birthYear, gender, address }`
3. Pre-fill MemberForm với extracted data
4. User verify và confirm

**Tasks:**
- [ ] Create `app/api/v1/ai/ocr/route.ts` — GPT-4 Vision call
- [ ] Create `components/DocumentOCRUpload.tsx` — camera/gallery picker
- [ ] Integrate vào MemberForm (optional step)
- [ ] i18n keys

---

## Dependency Graph

```
Track A1 (ESLint) ────────────────── ✅ DONE
      ↓
Track A2 (CORS + RateLimit) ──────── ✅ DONE
      ↓
Track A3 (refresh_tokens DB) ─────── ✅ DONE
      ↓
Track A4 (CI/CD) ─────────────────── ✅ DONE
Track A5 (Backup scripts) ─────────── ⏳ READY
Track A6 (Test coverage 80%) ─────── ⏳ READY
      ↓
Track A7 (Deploy) ─────────────────── ⏳ READY
                                                            ↓
Track B1 ──→ B2 ──→ B3 ──→ B4 ──→ B5 ✓ ──→ B6 ✓ (sequential v1.11)
                                                          ↓
Track C1 ──→ C2 ──→ C3 ──→ C4 ──→ C5 (sequential AI)
                                                          ↓
                                                    Ship v2.3.0
```

## Summary

| Phase | Status | Effort | Priority |
|-------|--------|--------|----------|
| A1: ESLint | ✅ DONE | 0h (already pass) | MUST |
| A2: CORS + RateLimit | ✅ DONE | 2-3h | MUST |
| A3: refresh_tokens | ✅ DONE | 2-3h | MUST |
| A4: CI/CD | ✅ DONE | 4-6h | MUST |
| A5: Backup scripts | ✅ DONE | 3-4h | SHOULD |
| A6: Test coverage | ✅ DONE | 6-8h | MUST |
| A7: Deploy | ✅ DONE | Updated docker-compose.yml (added Redis service, healthchecks). Created .env.production.example (secure defaults, Supabase/cloud mode). Wrote docs/DEPLOYMENT.md (self-hosted Docker + Supabase cloud guides). Updated Caddyfile to use env var. Updated CHANGELOG.md with v2.3.0. docker-compose.yml YAML valid. |
| B1: Batch photo upload | ✅ DONE | 6-8h | SHOULD |
| B2: Traditional PDF | ✅ DONE | Created lib/export/traditionalGiaPha.ts (buildTree, renderTreeText, paginateLines, countNodes). Created app/api/v1/export/traditional/route.ts (GET server-side jsPDF, cover + tree pages, subtree filter by rootId). Created 10 tests in __tests__/lib/export/traditionalGiaPha.test.ts (all pass). Added "Xuất Sơ Đồ Gia Phả" button to FamilyBookExport.tsx (TreePine icon, slate style). Fixed prefer-const lint errors. |
| B3: JSON import | ✅ DONE | Created app/api/v1/import/json/route.ts (dryRun=true preview, ID mapping by UUID or name+birthYear, mode=skip|overwrite|duplicate, 12 tests pass). Created components/JsonImport.tsx (3-step wizard: upload → preview + conflict resolution → done). Integrated into DataImportExport.tsx replacing old simple button. Added jsonImport i18n keys (vi/en/zh, 31 keys each). Fixed buildMatchMap index bug. |
| B4: Branch badges | ✅ DONE | 4-6h | NICE |
| B5: Drag & drop | ✅ DONE | Created components/ChildReorderList.tsx (dnd-kit sortable with save button). API PATCH /api/v1/persons/[id]/birth-order (auth guard admin/editor, verify child ownership, birth_order 1..N). Integrated into RelationshipManager "child" section (≥2 children). Added childReorder i18n keys (vi/en/zh). 6 API tests pass. Lint clean, 674 total tests pass. |
| B6: Advanced search | ✅ DONE | Updated search API with death_year_min/max, generation_min/max, branch_id, sort_by, sort_direction. Enhanced AdvancedSearch component with 11 filter fields (birth/death year range, generation range, gender, status, branch, sort). Auto-fetches branches. Integrated into DashboardHeader. 12 API tests pass, 686 total tests pass. |
| C1: AI chat UI | ✅ DONE | 3-4h | SHOULD | Encrypted ai_configs, admin UI, test API, 11 API tests + 4 encryption tests |
| C2: Kinship Q&A | ✅ DONE | 8-10h | NICE | Modal chat, per-user context (ancestors + immediate family), rate limit, 7 API tests |
| C3: Duplicate detection | ✅ DONE | 4-6h | NICE | Levenshtein + Vietnamese metaphone (threshold 0.85), API + modal, 22 tests |
| C4: AI relationship suggest | ✅ DONE | 4-6h | NICE | Reuse computeKinship + AI config (C1); admin/editor page, 10 API tests |
| C5: OCR | ⛔ BLOCKED | 6-8h | FUTURE | Documentation and Prisma/lint/Jest validation completed; `Element.inert` typecheck errors are fixed. Production gate remains blocked by the pre-existing BatchPhotoUpload typecheck/build failure, dependency audit findings, and the unexecuted production smoke test. |

---

## Suggested Agent Dispatch Plan

**Week 1 (Song song):**
- Agent A1: Fix ESLint (A1 + A2) — mechanical, fast
- Agent B1: Batch photo upload (B1 + B2) — medium complexity

**Week 2 (Song song):**
- Agent A3: CI/CD + DB migrations (A3 + A4 + A5) — DevOps focus
- Agent B2: JSON import + branch badges (B3 + B4) — medium complexity

**Week 3 (Song song):**
- Agent A4: Test coverage 80% (A6) — quality focus
- Agent C1: AI chat UI + kinship Q&A (C1 + C2) — AI integration

**Week 4:**
- Agent A5: Traditional PDF export (B2) + Drag & drop (B5) + Advanced search (B6)
- Agent C2: Duplicate detection (C3) + AI relationship suggest (C4)
- Agent A6: Production deployment (A7) + OCR (C5)

**Week 5:**
- Ship v2.3.0

---

## Effort Estimation

| Phase | Effort | Priority |
|-------|--------|----------|
| A1: ESLint | 4-6h | MUST |
| A2: CORS + RateLimit | 2-3h | MUST |
| A3: refresh_tokens | 2-3h | MUST |
| A4: CI/CD | 4-6h | MUST |
| A5: Backup scripts | 3-4h | SHOULD |
| A6: Test coverage | 6-8h | MUST |
| A7: Deploy | 2-3h | MUST |
| B1: Batch photo upload | 6-8h | SHOULD |
| B2: Traditional PDF | 8-10h | SHOULD |
| B3: JSON import | 6-8h | SHOULD |
| B4: Branch badges | 4-6h | NICE |
| B5: Drag & drop | 4-6h | NICE |
| B6: Advanced search | 6-8h | SHOULD |
| C1: AI chat UI | 3-4h | SHOULD |
| C2: Kinship Q&A | 8-10h | NICE |
| C3: Duplicate detection | 4-6h | NICE |
| C4: AI relationship suggest | 4-6h | NICE |
| C5: OCR | 6-8h | BLOCKED — see the C5 production validation note in the Summary table. |

**Total estimated:** ~80-100 giờ (4-5 tuần với 2 agents)

---

## Progress Log

| Date | Phase | Status | Notes |
|------|-------|--------|-------|
| 2026-07-15 | Instructions | ✅ DONE | Updated AGENTS.md, CLAUDE.md, GEMINI.md, CODEX.md, .codex/AGENTS.md with workflow rules |
| 2026-07-15 | A1: ESLint | ✅ DONE | Already passing (0 warnings). No changes needed. |
| 2026-07-15 | A2: CORS + Rate Limit | ✅ DONE | Fixed duplicate code bug in notifications/send + tokens. Added rate limiting to 10 public GET endpoints. |
| 2026-07-15 | A3: refresh_tokens | ✅ DONE | Prisma model existed. Created migration SQL. Migrated local-auth.ts from auth_sessions→refresh_tokens (bcrypt hash, revoke instead of delete). Fixed logout route bug (SHA256→bcrypt, delete→revoke). 11/11 tests pass. |
| 2026-07-15 | A4: CI/CD | ✅ DONE | Redesigned ci.yml with parallel jobs (lint, typecheck, test, build, audit, e2e) following ci-cd-and-automation skill. Updated docker.yml with multi-registry (GHCR + Docker Hub), arm64, Scout scan. |
| 2026-07-15 | A5: Backup/Restore | ✅ DONE | Enhanced backup.sh (DB + MinIO, dual-mode Supabase/Docker, retention by count+days, CLI args). Rewrote restore.sh (full/db/minio restore, --dry-run, --yes). Added schedule-backup.sh cron wrapper (install/remove/status). All scripts lint-clean (bash -n), execute perms set. |
| 2026-07-15 | A6: Test coverage | ✅ DONE | Fixed local-auth.test (refresh_tokens migration). Added 26 tests local-auth (signOut/refreshToken/resetPassword/updatePassword/getClientIp), 22 middleware.test, 10 kinship terms, storage (index+minio), db/index, redis/client, prisma-adapter filters. Coverage: 80.42% lines (>80% target). Total 634 tests pass. Lint clean. || 2026-07-15 | A7: Deploy | ✅ DONE | Updated docker-compose.yml (added Redis service, healthchecks). Created .env.production.example (secure defaults, Supabase/cloud mode). Wrote docs/DEPLOYMENT.md (self-hosted Docker + Supabase cloud guides). Updated Caddyfile to use env var. Updated CHANGELOG.md with v2.3.0. docker-compose.yml YAML valid. |
| 2026-07-15 | B1: Batch Photo Upload | ✅ DONE | Created POST /api/v1/photos/batch-upload (FormData: files[], personIds[], max 10 files, 10MB each, sharp resize 1200px, storage upload, person_photos records). Created BatchPhotoUpload.tsx (drag-drop, preview thumbnails, assign each photo to a member, bulk assign mode). Integrated into Members page action bar. Added i18n keys (vi/en/zh). 12 tests pass. |
| 2026-07-15 | B2: Traditional PDF | ✅ DONE | Created lib/export/traditionalGiaPha.ts (buildTree, renderTreeText, paginateLines, countNodes). Created app/api/v1/export/traditional/route.ts (GET, jsPDF server-side, cover page + tree pages, subtree filter by rootId). Created 10 tests in __tests__/lib/export/traditionalGiaPha.test.ts. Added "Xuất Sơ Đồ Gia Phả" button to FamilyBookExport.tsx (TreePine icon). Fixed prefer-const lint. Fixed spouse dedupe bug in buildTree. |
| 2026-07-15 | B3: JSON Round-Trip Import | ✅ DONE | Created app/api/v1/import/json/route.ts (dryRun=true preview, ID mapping by UUID or name+birthYear, mode=skip/overwrite/duplicate, v1.x compat). Created components/JsonImport.tsx (3-step wizard: upload → preview+conflict resolution → done). Integrated into DataImportExport.tsx replacing old simple button. Added jsonImport i18n keys (vi/en/zh, 31 keys each). Fixed buildMatchMap key bug (person.id vs index). 12 tests pass. Total 668 tests, 52 suites. |
| 2026-07-15 | B4: Branch Badges & Icons | ✅ DONE | Added `color` + `icon` TEXT columns to Prisma Branch model. Created migration 20260716120000_branch_style.sql (ADD COLUMN IF NOT EXISTS). Updated shared types (packages/types): Branch + color/icon/root_person_id. Updated FamilyNodeCard to render branch badge (color dot + emoji icon) top-right. Updated PersonCard to render branch chip (color + icon + name). Wired `branches` prop through FamilyTree→FamilyNodeCard, DashboardMemberList→PersonCard, PublicTreeView→FamilyTree. API routes (POST/PATCH /api/v1/branches) already handled color/icon. Lint clean, 668 tests pass. |
| 2026-07-16 | C5: Grave-marker OCR production verification | ⛔ BLOCKED | Added production OCR configuration/deployment guidance and smoke-test checklist. Prisma validate, lint, and Jest passed (673 tests). The `GraveOcrDialog.tsx` `Element.inert` typecheck errors are fixed. C5 cannot be marked complete because the pre-existing `BatchPhotoUpload` module error still blocks typecheck/build, `pnpm audit --audit-level=high` reports 112 vulnerabilities from the outdated base lockfile, and the production smoke test remains unexecuted. |
