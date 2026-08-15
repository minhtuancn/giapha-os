# Plan: Chuyển Gia Phả OS sang PostgreSQL/Prisma thuần

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Loại bỏ hoàn toàn Supabase khỏi runtime, build, cấu hình production và tài liệu vận hành hiện hành. Ứng dụng chỉ dùng PostgreSQL qua Prisma, local JWT, Redis blacklist và MinIO/local storage.

**Architecture:** Gỡ `@supabase/supabase-js` & `@supabase/ssr`; chuyển memorial, setup/missing-config, build/deploy vars; hoàn chỉnh Fastify local auth/invitation; dọn scripts/tests/docs hiện hành; KHÔNG bật Native RLS ở đợt này.

---

## Phase 0: Pre-flight Audit

### Task 0.1: Lập danh sách file/runtime/config/test/docs cần xử lý

- [ ] **Step 1: Grep runtime references cần xóa hoặc chuyển đổi**

```bash
grep -rn "supabase\|SUPABASE\|NEXT_PUBLIC_SUPABASE\|@supabase/supabase-js\|@supabase/ssr\|createClient\|createServerClient" \
  --include="*.ts" --include="*.tsx" --include="*.mjs" --include="*.sh" --include="*.yml" --include="*.yaml" --include="*.json" --include="*.toml" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.turbo \
  app/ components/ lib/ utils/ hooks/ scripts/ middleware.ts package.json \
  .env.example docker-compose.yml Dockerfile vercel.json next.config.* \
  > /tmp/supabase-runtime-refs.txt
```

- [ ] **Step 2: Grep test helpers đang dùng tên Supabase**

```bash
grep -rn "supabase\|createMockSupabase" \
  --include="*.ts" --include="*.tsx" \
  --exclude-dir=node_modules --exclude-dir=.next \
  __tests__/ apps/api/src/__tests__/ \
  > /tmp/supabase-test-refs.txt
```

- [ ] **Step 3: Grep docs/guides hiện hành cần cập nhật**

```bash
grep -rn "supabase\|SUPABASE" \
  --include="*.md" --include="*.txt" \
  docs/ README.md AGENTS.md CLAUDE.md CODEX.md GEMINI.md .github/ \
  > /tmp/supabase-doc-refs.txt
```

Expected: Danh sách đầy đủ để kế hoạch các phase tiếp theo.

---

## Phase 1: Runtime & Dependencies (Critical)

### Task 1.1: Gỡ packages và biến môi trường Supabase

- [ ] **Step 1: Xóa dependency**

```bash
pnpm remove @supabase/supabase-js @supabase/ssr
```

- [ ] **Step 2: Cập nhật `.env.example`** — xóa Supabase vars, giữ Prisma/Redis/MinIO

```env
# Auth
AUTH_PROVIDER=local
JWT_SECRET=change_this_to_random_64_char_hex_string

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/giapha"
REDIS_URL="redis://localhost:6379"

# Storage
STORAGE_PROVIDER=local

# App
SITE_URL="http://localhost:3000"

# Optional
# REDIS_PASSWORD=
# MINIO_ENDPOINT=
# MINIO_ACCESS_KEY=
# MINIO_SECRET_KEY=
# MINIO_BUCKET=
# CRON_SECRET=
```

- [ ] **Step 3: Cập nhật `docker-compose.yml`** — xóa build args & env Supabase

- [ ] **Step 4: Cập nhật `Dockerfile`** — xóa ARG `NEXT_PUBLIC_SUPABASE_*`

- [ ] **Step 5: Cập nhật `vercel.json`** — xóa Supabase cron env nếu có

- [ ] **Step 6: Commit**

```bash
git add package.json .env.example docker-compose.yml Dockerfile vercel.json
git commit -m "chore: remove Supabase packages and env vars"
```

### Task 1.2: Chuyển trang Memorial sang Prisma

- [ ] **Step 1: Đọc `app/memorial/[id]/page.tsx` và hiểu query hiện tại**

- [ ] **Step 2: Viết Prisma server-side query thay `createAnonClient()`**

```typescript
// Trong generateMetadata và MemorialPage component
import { getDb } from "@/lib/db";
// hoặc PrismaClient trực tiếp nếu cần public read không qua adapter
```

Logic: chỉ lấy `grave_records` với `public_memorial = true`, join `persons`, `grave_events`, `grave_photos`.

- [ ] **Step 3: Xóa import `@supabase/supabase-js` và `createAnonClient`**

- [ ] **Step 4: Test thủ công** — truy cập `/memorial/<id>` với public=true và public=false

- [ ] **Step 5: Commit**

```bash
git add app/memorial/[id]/page.tsx
git commit -m "refactor(memorial): use Prisma instead of Supabase client"
```

### Task 1.3: Cập nhật trang Setup & Missing DB Config

- [ ] **Step 1: `app/setup/page.tsx`** — xóa logic tạo link Supabase SQL Editor; chuyển hướng dẫn sang Prisma migration commands

- [ ] **Step 2: `app/missing-db-config/page.tsx`** — xóa hướng dẫn Supabase; đưa hướng dẫn `DATABASE_URL` cho PostgreSQL/Prisma

- [ ] **Step 3: Commit**

```bash
git add app/setup/page.tsx app/missing-db-config/page.tsx
git commit -m "docs(ui): update setup and missing-db-config for PostgreSQL/Prisma"
```

### Task 1.4: Sửa OCR config route (`PGRST116` handling)

- [ ] **Step 1: `app/api/v1/ocr/config/route.ts`** — đổi `isMissingConfigError` từ code `PGRST116` sang error handling chung của Prisma adapter (null/empty result)

- [ ] **Step 2: Commit**

```bash
git add app/api/v1/ocr/config/route.ts
git commit -m "refactor(ocr): remove Supabase-specific error code check"
```

---

## Phase 2: Fastify Self-hosted API (apps/api)

### Task 2.1: Thay các auth placeholder bằng local auth

- [ ] **Step 1: Tạo/đảm bảo bảng local auth trong Prisma schema** — `auth_users`, `auth_sessions`

- [ ] **Step 2: `apps/api/src/routes/auth/login.ts`** — verify password với bcrypt, tạo JWT, trả access/refresh token

- [ ] **Step 3: `apps/api/src/routes/auth/register.ts`** — tạo user, hash password, tạo profile, trả tokens

- [ ] **Step 4: `apps/api/src/routes/auth/refresh.ts`** — verify refresh token, issue access token mới

- [ ] **Step 5: `apps/api/src/routes/auth/me.ts`** — decode JWT, trả user profile

- [ ] **Step 6: `apps/api/src/routes/auth/logout.ts`** — blacklist refresh token trong Redis, xóa cookie

- [ ] **Step 7: `apps/api/src/routes/auth/forgot-password.ts`** — tạo reset token, gửi email (Resend), lưu token

- [ ] **Step 8: `apps/api/src/routes/auth/reset-password.ts`** — verify token, update password hash

- [ ] **Step 9: `apps/api/src/routes/invitations/accept.ts`** — verify invitation token, tạo user via local auth, set password

- [ ] **Step 10: Run test**

```bash
cd apps/api && pnpm test
```

- [ ] **Step 11: Commit**

```bash
git add apps/api/src/routes/auth/ apps/api/src/routes/invitations/ apps/api/prisma/schema.prisma
git commit -m "feat(api): implement local auth routes for Fastify API"
```

---

## Phase 3: Scripts Migration & Legacy Tools

### Task 3.1: Chuyển scripts seed/demo/schema sang Prisma/local auth

- [ ] **Step 1: `scripts/seed-admin-units.ts`** — dùng PrismaClient trực tiếp thay Supabase client

- [ ] **Step 2: `scripts/create-demo-user.mjs`** — dùng local auth: tạo auth_users record, hash password, tạo profile

- [ ] **Step 3: `scripts/apply-schema.mjs`** — chạy `pnpm db:push` hoặc `prisma migrate deploy` thay pg_dump Supabase

- [ ] **Step 4: `scripts/deploy.sh`** — xóa build args Supabase

- [ ] **Step 5: `scripts/setup-self-hosted.sh`** — xóa check Supabase env vars; thêm check DATABASE_URL, REDIS_URL, JWT_SECRET

- [ ] **Step 6: Commit**

```bash
git add scripts/seed-admin-units.ts scripts/create-demo-user.mjs scripts/apply-schema.mjs scripts/deploy.sh scripts/setup-self-hosted.sh
git commit -m "refactor(scripts): migrate setup scripts to Prisma/local auth"
```

### Task 3.2: Cô lập legacy Supabase import tools

- [ ] **Step 1: Tạo thư mục `scripts/legacy/supabase-import/`**

```bash
mkdir -p scripts/legacy/supabase-import
```

- [ ] **Step 2: Di chuyển `migrate-data.sh`, `migrate-storage.sh` vào đó**

- [ ] **Step 3: Thêm README trong thư mục mô tả one-time migration usage**

- [ ] **Step 4: Commit**

```bash
git add scripts/legacy/
git commit -m "chore(scripts): move Supabase import tools to legacy/"
```

---

## Phase 4: Tests & Mock Cleanup

### Task 4.1: Đổi test helpers từ tên Supabase sang Database Adapter

- [ ] **Step 1: `__tests__/utils.ts`** — đổi `createMockSupabaseClient` thành `createMockDatabaseAdapter` hoặc `createMockPrismaAdapter`; giữ fluent interface tương thích

- [ ] **Step 2: `__tests__/setup.ts`** — xóa env Supabase giả; chỉ set `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `DATABASE_URL`, `REDIS_URL`

- [ ] **Step 3: `__tests__/integration/component-migrations.test.ts`** — đổi "Supabase Storage" thành "MinIO/local storage"

- [ ] **Step 4: `__tests__/integration/phase-c.test.ts`** — đổi tên helper và mock thành Prisma adapter mock

- [ ] **Step 5: Thêm test memorial public guard**

```typescript
// __tests__/lib/memorial-public-guard.test.ts
it("public memorial only shows public=true grave", async () => { ... });
```

- [ ] **Step 6: Thêm test auth flows local auth + Redis**

- [ ] **Step 7: Run test suite**

```bash
pnpm test
```

Expected: 561+ tests pass, coverage maintained.

- [ ] **Step 8: Commit**

```bash
git add __tests__/
git commit -m "test: rename Supabase mocks to DatabaseAdapter, add memorial/auth tests"
```

---

## Phase 5: Documentation Updates

### Task 5.1: Cập nhật tài liệu hiện hành

- [ ] **Step 1: `README.md`** — xóa hướng dẫn Supabase, Vercel deploy buttons; cập nhật Tech Stack table; thêm self-hosted PostgreSQL/Redis/MinIO steps

- [ ] **Step 2: `CLAUDE.md`** — xóa Supabase reference, cập nhật Authentication/Authorization section, Critical Gotchas, DB Adapter pattern

- [ ] **Step 3: `AGENTS.md`** — tương tự CLAUDE.md

- [ ] **Step 4: `docs/DEPLOY_GO7S_SELFHOSTED.md`** — xóa Supabase setup; chỉ PostgreSQL/Prisma, Redis, MinIO

- [ ] **Step 5: `docs/ARCHITECTURE_SUMMARY.md`, `DATABASE_ARCHITECTURE.md`, `BACKEND_ARCHITECTURE.md`** — xóa Supabase, mô tả kiến trúc đích

- [ ] **Step 6: `docs/schema.sql` header comment** — xóa "Supabase PostgreSQL" reference

- [ ] **Step 7: `apps/api/prisma/schema.prisma` header** — xóa "Synced with Supabase PostgreSQL"

- [ ] **Step 8: Các spec/plan lịch sử** — thêm header comment: `<!-- HISTORICAL: Supabase removal plan dated 2026-06-03. Superseded by 2026-08-03 PostgreSQL-only plan. -->`

- [ ] **Step 9: `.github/copilot-instructions.md`** — cập nhật tương tự CLAUDE.md

- [ ] **Step 10: Commit**

```bash
git add README.md CLAUDE.md AGENTS.md docs/ .github/copilot-instructions.md apps/api/prisma/schema.prisma
git commit -m "docs: update all docs for PostgreSQL/Prisma-only architecture"
```

---

## Phase 6: Verification

### Task 6.1: Lint & Type check

- [ ] **Step 1:**

```bash
pnpm lint
```

Expected: 0 warnings.

- [ ] **Step 2:**

```bash
npx tsc --noEmit
```

Expected: exit code 0.

### Task 6.2: Full test suite

- [ ] **Step 1:**

```bash
pnpm test:coverage
```

Expected: 561+ tests pass, coverage thresholds met.

### Task 6.3: Build check

- [ ] **Step 1:**

```bash
pnpm build
```

Expected: build thành công, không yêu cầu Supabase env.

### Task 6.4: Smoke test manual

- [ ] **Step 1: Khởi động dev server**

```bash
pnpm dev
```

- [ ] **Step 2: Kiểm tra:**
  - `/login` → đăng ký tài khoản mới (local auth)
  - `/memorial/<public-id>` → hiển thị memorial công khai
  - `/memorial/<private-id>` → 404 hoặc notFound
  - `/setup` → hướng dẫn PostgreSQL/Prisma
  - `/missing-db-config` → hướng dẫn DATABASE_URL
  - Upload ảnh thành viên → lưu MinIO/local
  - Logout → Redis blacklist hoạt động

---

## Acceptance Checklist Summary

- [ ] Không còn `@supabase/*` trong `package.json` dependencies
- [ ] `rg` không tìm thấy import `@supabase/*` hay biến `SUPABASE` trong `app/`, `components/`, `lib/`, `utils/`, `hooks/`, `scripts/`, `middleware.ts`, `package.json`, `.env.example`, `docker-compose.yml`, `Dockerfile`, `vercel.json`, `next.config.*`
- [ ] `rg` không tìm thấy mock/helper tên `Supabase` trong `__tests__/` (trừ legacy)
- [ ] Memorial public chỉ hiển thị record `public_memorial = true`
- [ ] Login/refresh/logout/register/invitation self-hosted dùng local auth + Redis
- [ ] `pnpm lint`, `pnpm test`, `pnpm build` hoàn tất
- [ ] Tài liệu setup/deploy chỉ hướng dẫn PostgreSQL, Redis, MinIO/local storage