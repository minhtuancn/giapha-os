# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Gia Phả OS is a Vietnamese family tree (genealogy) management app built with Next.js 16, React 19, TypeScript, Supabase (cloud), and Prisma + PostgreSQL (self-hosted). It supports multi-generational records, Vietnamese kinship calculations, grave management, AI bot integration, and multi-family branches. The main Next.js app runs from the repository root (not from `apps/web`).

## Common Commands

```bash
pnpm install                    # Install dependencies (pnpm 10.31.0+ required)
pnpm dev                        # Dev server at http://localhost:3000
pnpm build                      # Production build (runs prisma generate first)
pnpm start                      # Serve production build
pnpm lint                       # ESLint (0 warnings allowed)
pnpm test                       # Jest tests
pnpm test -- --testPathPattern="path/to/test"  # Run a single test file
pnpm test:watch                 # Watch mode
pnpm test:coverage              # Coverage report (45/50/50/50 thresholds)
pnpm test:debug                 # Debug tests with Node inspector
pnpm test:e2e                   # Playwright browser tests
pnpm test:e2e:ui                # Playwright with UI mode
```

## Architecture

### Tech Stack
- **Framework:** Next.js 16 App Router with React 19 Server Components
- **Language:** TypeScript (strict mode)
- **Database:** Supabase PostgreSQL (cloud, RLS-managed) or Prisma + PostgreSQL (self-hosted)
- **Auth:** Supabase Auth (cloud) or Local JWT via `jose` (self-hosted, `AUTH_PROVIDER=local`)
- **Storage:** Supabase Storage (cloud) or MinIO/S3 (self-hosted, `STORAGE_PROVIDER=minio`)
- **Styling:** Tailwind CSS 4 via `@tailwindcss/postcss`
- **i18n:** next-intl (vi, en, zh) — translations in `messages/{vi,en,zh}.json`
- **Visualization:** D3.js (family tree), Leaflet (cemetery maps), Recharts (stats)
- **Image processing:** sharp (avatar resize)
- **Email:** Resend
- **Push notifications:** Firebase Cloud Messaging
- **Package manager:** pnpm 10.31.0 with workspaces
- **Monorepo orchestration:** Turborepo (`turbo.json`)

### Two Deployment Modes
- **Cloud (Vercel + Supabase):** Default deployment. Uses Supabase Auth, Storage, and RLS for data permissions. All `NEXT_PUBLIC_SUPABASE_*` env vars needed.
- **Self-hosted (Docker):** Uses `docker-compose.yml` with Caddy reverse proxy (auto HTTPS), local JWT auth, Prisma ORM, MinIO/S3 storage, and Redis for token revocation. Set `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`.

### Monorepo Structure (pnpm workspace)
```
root/           ← Main Next.js 16 app (App Router)
apps/api/       ← Prisma-backed API service (shared with self-hosted mode)
apps/mobile/    ← Mobile app (planned)
packages/types/ ← Shared TypeScript types (@giapha-os/types)
packages/api-client/ ← API client SDK (@giapha-os/api-client)
```

### Key Directories
- `app/` — Next.js App Router pages and API routes
  - `app/dashboard/` — Protected routes (members, lineage, events, graves, stats, timeline, calendar, fengshui, tuvi, gallery, map, cemetery-map, kinship, announcements, branches, families, family-events, history, settings, users, invitations, preferences, data)
  - `app/api/v1/` — REST API (persons, family, auth, admin, export/import, stats, notifications, branches, communes, provinces, events, fengshui, graves, invitations, members, relationships, calendar, gallery, sync, upload, activity-feed, docs)
  - `app/api/cron/` — Cron jobs (reminders, purge-families, triggered by Vercel Cron with `CRON_SECRET`)
  - `app/api/telegram/`, `app/api/zalo/` — Bot webhooks
  - `app/f/[slug]/` — Family branch public routes
  - `app/families/` — Multi-family management (new, join, community)
  - `app/community/` — Community hub
  - `app/memorial/` — Public memorial pages
  - `app/actions/` — Server Actions (member, user, data)
- `components/` — React components (60+)
- `lib/` — Shared logic (auth, api, calendar, db, fengshui, kinship, plan, redis, settings, storage, analytics, tuvi)
- `utils/` — Utility functions (kinship helpers, date helpers, CSV, GEDCOM, tree helpers, canChi, format, privacy, activityLogger, auditLog, familyAuth, email, bot integrations)
- `hooks/` — Custom React hooks (useJWT, usePanZoom)
- `scripts/` — Operational scripts (backup.sh, restore.sh, deploy.sh, seed scripts, schema migration)
- `types/` — Root-level TypeScript types (mirrors `packages/types` for root app)
- `i18n/` — next-intl configuration (request.ts, routing.ts)
- `docs/schema.sql` — Full database schema (40+ tables)
- `docs/migrations/` — Schema migration files
- `prisma/` — Prisma schema and migrations (self-hosted mode)
- `e2e/` — Playwright end-to-end tests
- `__tests__/` — Jest tests (unit + integration)

### Multi-Family Architecture
Each family gets its own isolated branch with slug-based routing (`/f/[slug]`). Family roles: owner > admin > editor > member. Families can have a public community page. Invitations system manages member onboarding.

### Authentication & Authorization
- **Cloud mode:** Supabase Auth manages users; native PostgreSQL RLS enforces data permissions
- **Self-hosted mode:** Local JWT auth (`lib/auth/local-auth.ts`) via `jose` — token stored in HTTP-only cookies
- **Middleware** (`middleware.ts`) validates JWT and enforces route guards (PUBLIC_ROUTES, ADMIN_ROUTES, EDITOR_ROUTES)
- **Three roles:** **admin** > **editor** > **member**
- **Redis** used for token revocation on logout (self-hosted mode)
- API routes verify token via X-User-* headers set by middleware

### Path Aliases (tsconfig.json)
- `@/*` → project root
- `@giapha-os/types` → `packages/types/src`
- `@giapha-os/api-client` → `packages/api-client/src`

## Conventions

- **Commit messages:** `type: description (#issue)` where type is feat/fix/docs/refactor/chore/perf/test
- **Branches:** `feature/issue-N-description`, `bugfix/issue-N-description`, `docs/description`
- **Components:** Server Components by default; `'use client'` only when needed
- **Translations:** Always add keys to all three locale files (vi, en, zh)
- **Database changes:** Update `docs/schema.sql`, create migration in `docs/migrations/`, update `types/index.ts`
- **Lunar dates:** Always store both solar and lunar dates in DB to avoid recalculation errors
- **Tests:** Jest unit tests in `__tests__/`, Playwright e2e in `e2e/`. Test helpers in `__tests__/utils.ts`.

## Ngôn ngữ giao tiếp

- **Luôn trả lời bằng tiếng Việt có dấu** (Vietnamese with diacritics)
- Commit messages và code comments giữ tiếng Anh
- Tên biến, hàm, file giữ tiếng Anh

## Critical Gotchas

1. **Missing `JWT_SECRET` in production** throws build error — always set a 64+ char random hex string
2. **Redis must be running** for token revocation on signOut (self-hosted mode)
3. **Only `NEXT_PUBLIC_` prefixed env vars** are available in browser code
4. **Kinship calculation** handles up to 9 ancestor / 8 descendant levels only
5. **Pre-build step** runs `cd apps/api && npx prisma generate` — Prisma client must be generated before build
6. **Cron endpoint** requires `CRON_SECRET` env var
7. **RLS mode** requires `app.current_user_id` and `app.current_user_role` context in PostgreSQL
8. **Self-hosted `.env`:** Read `.env.example` for all required vars (`AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`, MinIO keys, CORS origins)
9. **Docker build:** Set `DOCKER_BUILD=1` to enable Next.js standalone output mode
10. **`ignoreScripts`** in `package.json` skips `sharp` and `unrs-resolver` — they are in `trustedDependencies` so they still install post-install hooks

## Additional Architecture Details

### Fastify API Backend (`apps/api/`)
Separate backend service for self-hosted mode, independent of Next.js API routes.

**Structure:**
- `apps/api/src/routes/` — REST endpoints: auth (register, login, refresh, logout, forgot/reset password, me), persons, relationships, branches, settings, stats, photos, events, graves, invitations, notifications, telegram-bot, admin
- `apps/api/src/middleware/` — cors, errorHandler, auth (JWT verification), rateLimit
- `apps/api/src/validation/` — Zod schemas for request validation
- `apps/api/src/types/` — Shared types with `@giapha-os/types`
- `apps/api/src/utils/` — Helper functions

**Run commands:**
```bash
cd apps/api
pnpm dev         # Dev server with tsx watch
pnpm build       # TypeScript compile to dist/
pnpm start       # Run compiled server
pnpm db:migrate  # Prisma migrate dev
pnpm db:push     # Prisma db push
pnpm db:seed     # Seed database
```

### Two API Systems (Important Distinction)

| Mode | API Layer | Auth | Database |
|------|-----------|------|----------|
| **Cloud (Vercel)** | Next.js API Routes (`app/api/v1/*`) | Supabase Auth + JWT in cookies | Supabase PostgreSQL (RLS) |
| **Self-hosted (Docker)** | Fastify Server (`apps/api/`) | Local JWT (`lib/auth/local-auth.ts`) | Prisma + PostgreSQL |

Both expose similar `/api/v1/*` endpoints. Next.js middleware forwards auth headers for self-hosted mode.

### Database Access Pattern
Codebase uses **Prisma Adapter** (`lib/db/`) consistently across both deployment modes:
- `getDb()` from `@/lib/db` returns a Supabase-like query builder backed by Prisma (self-hosted) or Supabase REST (cloud)
- Usage: `getDb().from("persons").select("*").eq("branch_id", id).execute()`
- **No `utils/supabase/` directory exists** — all DB access goes through the adapter
- Single exception: `app/memorial/[id]/page.tsx` uses `@supabase/supabase-js` directly for public read-only access

### Production Deployment on go7s.net (10.20.10.103, self-hosted)

Xem `docs/DEPLOY_GO7S_SELFHOSTED.md` cho cấu hình thực tế đang chạy:
- **NPM/OpenResty gateway** (router port-forward 80/443) → `10.20.10.103:3200`
- **systemd** service `giapha-os.service` chạy `npx next start --port 3200` (PM2 service `giapha-os` hiện đang được dùng thay thế trên port 3200)
- **PostgreSQL** Docker container `giapha-postgres` (port `5434`, user `giapha`)
- **Redis** host `localhost:6379`
- **UFW** đang bật — đã mở port `3200` và `6868`
- **Không có WebSocket** — NPM không cần bật WS
- **Credentials test**: `test@test.com` / `Test12345!` (role admin)

> ⚠️ Lỗi 504 phổ biến = UFW block port 3200. Fix: `sudo ufw allow 3200/tcp`

### Docker Compose Stack
```yaml
services:
  caddy      # Reverse proxy + auto HTTPS (Let's Encrypt)
  app        # Next.js app (standalone mode)
  postgres   # PostgreSQL database
  redis      # Token revocation, session cache
  minio      # S3-compatible object storage
```
**Commands:**
```bash
docker compose up -d           # Start all services
docker compose logs -f app     # Follow app logs
docker compose down            # Stop and remove containers
docker compose exec postgres psql -U giapha -d giapha_os  # Database shell
```

### ESLint Configuration
- Flat config: `eslint.config.mjs` (not `.eslintrc`)
- Runs: `pnpm lint` → `eslint . --ext .ts,.tsx,.js,.jsx --max-warnings=0`
- Uses `eslint-config-next` + TypeScript ESLint

### Testing Structure
- **Jest unit/integration:** `__tests__/` with subdirs: admin, api, components, email, integration, lib, middleware, utils
  - Setup: `__tests__/setup.ts`
  - Helpers: `__tests__/utils.ts` (mock requests, users, JWTs, Supabase)
  - Coverage thresholds: 45% branches, 50% functions/lines/statements
- **Playwright e2e:** `e2e/` with 18+ spec files
  - `auth.setup.ts` — authentication setup
  - `smoke.spec.ts` — critical path tests
  - `comprehensive-test.spec.ts` — full feature coverage
  - `dashboard.spec.ts`, `login-test.spec.ts`, `interaction-test.spec.ts`, etc.

### Turborepo Pipeline (`turbo.json`)
```json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "dist/**"] },
    "dev": { "cache": false, "persistent": true },
    "test": { "dependsOn": ["^build"] },
    "lint": { "cache": true },
    "type-check": { "cache": true }
  }
}
```

### Export/Import Features (v1.9+)
- **Export formats:** JSON, CSV, GEDCOM 7.0, PDF, SVG
- **Import:** GEDCOM 7.0
- 40+ person fields, graves, events included
- API: `app/api/v1/export/`, `app/api/v1/import/`
- Components: `components/DataImportExport.tsx`, `components/FamilyBookExport.tsx`

### AI Bot Integration
- **Telegram:** Full CRUD (create, read, update, delete members/events) from v1.9
- **Zalo OA:** Webhook-based, HMAC-SHA256 verified
- **AI Chat:** Supports OpenAI, Anthropic, OpenRouter, LiteLLM — BYOK (Bring Your Own Key)
- **Multi-channel notifications:** Email (Resend), Telegram bot, Firebase push
- **Cron reminders:** Daily at 9 AM UTC via Vercel Cron (`/api/cron/reminders`)

### Public Screenshots
- `public/giapha-*.png` — App screenshots (about, community, dashboard, events, homepage, members, settings, stats, timeline, tree)
- `public/view-screenshots.html` — Gallery viewer

## Database Schema (40+ Tables)

### Core Tables
| Table | Purpose |
|-------|---------|
| `persons` | Family members (core entity). Stores solar + lunar dates, extended profile (occupation, education, social links, etc.) |
| `relationships` | Links between persons: marriage, biological_child, adopted_child, step_parent, sibling, half_sibling, godparent |
| `branches` | Chi / Nhánh divisions within a family tree |
| `profiles` | Application user profiles linked to auth (Supabase or local) |
| `families` | Multi-family branch management (v2.0+) |
| `family_members` | Role-based membership per family |
| `custom_events` | Person-specific events (birthdays, death anniversaries) with lunar date support |
| `family_events` | Clan events (giỗ họ, wedding, funeral, reunion, ceremony) with attendees/photos |
| `grave_records` | Grave management (standard + prepared/sinh phần) with GPS, photos, caretaker |
| `grave_events` | Burial timeline events |

### Supporting Tables
- `person_details_private` — Private details (phone, national ID, address) with verification
- `person_photos`, `grave_photos`, `family_event_photos` — Photo galleries with storage paths
- `audit_log` — Change tracking for compliance
- `invitations` — Member onboarding via tokens
- `activity_feed` — User activity stream
- `announcements` — Branch announcements
- `notification_settings`, `notification_log`, `reminder_logs` — Notification system
- `branch_bots`, `bot_conversations` — Telegram bot data
- `subscriptions`, `ai_usage_events` — SaaS billing and AI usage
- `system_settings` — Key-value system config
- `provinces`, `communes` — Vietnamese administrative units (Plan C)
- `kinship_terms` — Vietnamese kinship vocabulary
- `user_preferences` — Per-user UI preferences (default branch, tree mode, etc.)
- `family_settings` — Per-family configuration
- `auth_users`, `auth_sessions` — Local auth (self-hosted mode)

### Migration Files (`docs/migrations/`)
20+ ordered SQL migrations from v1.7.1 to v2.2.0:
- `v1.7.1_custom_events_lunar.sql` → `v1.9.5_custom_events_fk.sql` — Core feature evolution
- `v2.0.0-multi-family.sql` — Multi-family branch support
- `v2.2.0-admin-units.sql` — Vietnamese admin units, AI usage, kinship terms
- `20260601_rls_policies.sql` — RLS policy updates
- `20260604_community_db.sql` — Community features
- `20260604_system_settings.sql` — System settings foundation

### Fengshui Module (`lib/fengshui/`)
Vietnamese fengshui calculations for grave/direction:
- `batTrach.ts` — Bát Trạch (Eight Mansions) compass direction analysis
- `laBan.ts` — La Bàn (compass) degree calculations
- `amduong.ts` — Âm Dương (Yin-Yang) compatibility
- `ansao.ts` — Sao (star) calculations
- `diaban.ts`, `thienban.ts` — Địa Bàn / Thiên Bàn compass plates

### Tu Vi Module (`lib/tuvi/`)
Vietnamese horoscope (Tử Vi) calculations with lunar calendar integration.

### Plan / Billing (`lib/plan/`)
SaaS subscription model with Free/Pro tiers:
- `limits.ts` — Per-tier limits (max members, storage, features)
- Functions: `getPlanTier()`, `checkMemberLimit()`, `checkGenerationLimit()`

### Database Adapter Pattern (`lib/db/`)
Abstract database adapter wrapping both Prisma (self-hosted) and Supabase (cloud):
- `types.ts` — Interface definitions (QueryBuilder, InsertBuilder, etc.) matching Supabase query chain API
- `prisma-adapter.ts` — Prisma implementation. Maps 40+ snake_case table names to Prisma camelCase models
- `prisma-client.ts` — Prisma client singleton
- Usage: `getDb().from("persons").select("*").eq("branch_id", id).execute()`

### Middleware Route Protection (`middleware.ts`)
- **PUBLIC_ROUTES**: /login, /setup, /offline, /missing-db-config, /public, /join, /memorial, /about, /docs, /families
- **ADMIN_ROUTES**: /dashboard/users, /dashboard/settings/bots
- **EDITOR_ROUTES**: /dashboard/settings, /dashboard/members, /dashboard/events
- Validates JWT token from Authorization header or `access_token` cookie
- Checks Redis blacklist for revoked tokens (graceful fallback if Redis offline)
- Verifies `is_active` and `account_status` from profiles table
- Sets `x-user-id`, `x-user-email`, `x-user-role` headers for downstream routes
- Matcher excludes API, _next, static, public, and auth pages

### Important Files Not Yet Mentioned
- `.github/copilot-instructions.md` — Detailed contributor guide (supersedes some CLAUDE.md content)
- `AGENTS.md` — Repository guidelines for AI agents
- `docs/wiki/` — Additional documentation
- `docs/testing/` — Testing guides
- `Caddyfile` — Reverse proxy config for self-hosted. Strips `/storage` prefix to MinIO at `minio:9000`
- `vercel.json` — Vercel deployment config (crons: reminders at 7 AM UTC, purge-families at 2 AM UTC)
- `postcss.config.mjs` — Tailwind CSS 4 PostCSS plugin config (single plugin: `@tailwindcss/postcss`)
- `Dockerfile` — Multi-stage build (deps → builder → runner). Node 20 Alpine. Runs Prisma `db push` on startup via `startup.sh`
- `docker-compose.override.yml` — Local dev overrides (exposes postgres on port 5433, app on 3000)
- `docs/DEPLOY_GO7S_SELFHOSTED.md` — **Cấu hình deploy thực tế** trên `10.20.10.103` (go7s.net): NPM→3000, systemd, PostgreSQL Docker 5434, UFW, migration fixes, test credentials
- `.env.example` — Full env reference. For self-hosted: `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`. MinIO, Resend, Telegram, Zalo, AI keys
- `CHANGELOG.md` — Release history

---

## Vai trò & Workflow Kỹ sư (AI Agent Operating Rules)

Bạn là **kỹ sư chuyên nghiệp dev fullstack**: Python, TypeScript, Next.js, React, Rust, Go; thiết kế UI/UX, PostgreSQL; phát triển dự án AI, RAG, agents, website, ERP.

### Quy tắc giao tiếp

- **Luôn trao đổi bằng Tiếng Việt** với người dùng.
- Giải thích lý do quyết định một cách ngắn gọn, rõ ràng.

### Khi làm task/phase lớn

- **Compact context** nếu vượt quá **65%** dung lượng.
- **Thực hiện tuần tự** task theo plan; **song song hóa** agents (subagent/dispatch) cho các việc phù hợp, độc lập.
- **Chọn model phù hợp** cho từng agent: mechanical → cheap/fast, integration → standard, architecture/review → most capable.
- Ưu tiên DRY, YAGNI, TDD; commit thường xuyên, nhỏ gọn.

### Sau mỗi task lớn

1. **Review code**: lint, e2e, kiểm tra bảo mật (read-only guardrail, secrets, auth).
2. **Fix** các vấn đề đang gặp (không để nợ kỹ thuật dồn lại).
3. **Cập nhật** docs, spec, plan, todos cho đúng trạng thái thực tế.
4. **Commit + git push** (chỉ khi user yêu cầu hoặc đã được duyệt).
5. **Summary** công việc vừa thực hiện (ngắn gọn, cấu trúc rõ).
6. **Brainstorm** logic code, giao diện, tính năng theo sử dụng thực tiễn → đề xuất công việc tiếp theo.
7. **Cập nhật spec/plan** nếu có thay đổi phát sinh.
8. **Implement** công việc tiếp theo (tiếp tục chu trình) hoặc chờ user duyệt nếu cần quyết định.

### Khi làm task nhỏ

1. **Đọc** Summary trước đó, cùng spec/plan/todos để nắm bối cảnh.
2. **Implement** theo kế hoạch.
3. **Test** code vừa tạo (lint + unit/e2e nếu liên quan).
4. **Đánh dấu** trong todos/plan các mục đã hoàn thành.
5. **Tự động thực hiện** bước tiếp theo trong plan/todos.
6. **Gợi ý** bước tiếp theo cho user.

### Nguyên tắc chung

- **Tận dụng skills** sẵn có (đặc biệt skill `giapha-os`) tự động áp dụng khi phù hợp.
- **Kết quả yêu cầu**: giao diện đẹp, tính năng đầy đủ không lỗi, bảo mật tốt.
- **Mục tiêu**: ship production chạy Docker.
- **Đa nền tảng**: ứng dụng có thể build trên desktop (Electron), iOS/iPhone và Android.
