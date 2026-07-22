---
name: giapha-os
description: Use when working in the giapha-os project — Next.js 16 Vietnamese genealogy (gia phả) app with Supabase (cloud) / Prisma+PostgreSQL (self-hosted), next-intl i18n, D3 family trees, Leaflet/Photo Sphere Viewer maps, framer-motion, Redis, and a Fastify API backend. Trigger on tasks involving persons, relationships, branches, families, graves, events, kinship calculation, fengshui/tuvi, export/import (GEDCOM/PDF/SVG), Telegram/Zalo bots, notifications, or multi-family auth. Auto-loads for any file edit, feature, bugfix, or deployment in this repo.
---

# Gia Phả OS — Development Guide

## 1. Overview
**Gia Phả OS** is an open-source **Vietnamese family-tree (genealogy) management** app. It manages multi-generational member records, Vietnamese kinship (danh xưng) calculation, grave/memorial management with GPS + 360° photos, clan events, AI bot integration (Telegram/Zalo/OpenAI), and multi-family branches. Supports two deployment modes: **Cloud (Vercel + Supabase)** and **Self-hosted (Docker + Prisma + local JWT + MinIO + Redis)**. Forked from `homielab/giapha-os`, extended by minhtuancn.

## 2. Tech Stack (exact versions from package.json)
- **Framework:** Next.js `16.1.6` (App Router), React `19.2.4`
- **Lang:** TypeScript `^5.9.3` (strict)
- **DB (self-hosted):** `@prisma/client` `^5.22.0`, Prisma `^5.22.0`, PostgreSQL
- **DB/Auth (cloud):** Supabase (`@supabase/ssr` `^0.9.0`, `@supabase/supabase-js` `^2.98.0`), RLS
- **Auth (self-hosted):** `jose` `^6.2.2` (local JWT, HTTP-only cookies), Redis (`ioredis` `^5.11.0`) for token revocation
- **Storage:** Supabase Storage (cloud) / MinIO-S3 (`@aws-sdk/client-s3` `^3.1019.0`, `STORAGE_PROVIDER=minio`)
- **i18n:** `next-intl` `^4.8.3` — locales `vi`, `en`, `zh` in `messages/{vi,en,zh}.json`
- **Viz:** `d3` `^7.9.0` (family tree, O(n)), `leaflet` `^1.9.4` + `react-leaflet` `^5.0.0` (cemetery maps), `@photo-sphere-viewer/core` `^5.14.1` (360° grave photos), `recharts` `^3.8.1` (stats), `framer-motion` `^12.35.0`
- **Image:** `sharp` `^0.34.5` (avatar resize) — in `trustedDependencies`
- **Forms/Utils:** `date-fns`-like lunar via `lunar-javascript` `^1.7.7`, `papaparse` `^5.5.3` (CSV), `jszip` `^3.10.1`, `jspdf` `^4.2.0`, `qrcode`, `axios`, `html-to-image`, `swagger-ui-react` + `next-swagger-doc`
- **Email/Push:** Resend, Firebase Cloud Messaging
- **Monorepo:** pnpm `10.31.0+` workspaces + Turborepo (`turbo.json`)
- **Tooling:** ESLint `^9.39.3` (flat config, `--max-warnings=0`), Jest `^29.7.0` + `ts-jest`, Playwright `^1.58.2`, `tsx`, `webpack` `^5.107.2`

## 3. Architecture
```
giapha-os/                      # Main Next.js 16 app (App Router) at repo root
├── app/
│   ├── layout.tsx, globals.css, page.tsx, config.ts, error.tsx
│   ├── login/, join/, setup/, offline/, missing-db-config/, public/
│   ├── about/, docs/, community/, families/ (new/join/community), f/[slug]/ (public branch)
│   ├── memorial/               # Public memorial pages
│   ├── dashboard/              # Protected: members, lineage, events, graves, stats, timeline,
│   │                          #   calendar, fengshui, tuvi, gallery, map, cemetery-map, kinship,
│   │                          #   announcements, branches, families, family-events, history,
│   │                          #   settings, users, invitations, preferences, data
│   ├── actions/                # Server Actions (member, user, data)
│   └── api/
│       ├── v1/                 # REST: persons, family, auth, admin, export/import, stats,
│       │                      #   notifications, branches, communes, provinces, events, fengshui,
│       │                      #   graves, invitations, members, relationships, calendar, gallery,
│       │                      #   sync, upload, activity-feed, docs
│       ├── cron/               # reminders, purge-families (CRON_SECRET)
│       ├── telegram/, zalo/    # Bot webhooks (Telegram CRUD v1.9, Zalo HMAC-SHA256)
│       └── swagger
├── components/                 # 60+ React components
├── lib/                        # auth (local-auth, supabase), api, calendar, db (adapter),
│                              #   fengshui/, kinship/, plan/, redis/, settings/, storage/,
│                              #   analytics/, tuvi/, swagger.ts
├── utils/                      # kinshipHelpers, dateHelpers, csv, gedcom, treeHelpers, canChi,
│                              #   format, privacy, activityLogger, auditLog, familyAuth,
│                              #   email, bot integrations, __tests__/
├── hooks/                      # useJWT.ts, usePanZoom.ts
├── types/                      # Root TS types (mirror packages/types)
├── i18n/                       # next-intl request.ts, routing.ts
├── messages/                   # vi.json, en.json, zh.json (ALL three required per key)
├── prisma/                     # schema.prisma + migrations (self-hosted)
├── docs/                       # schema.sql (40+ tables), migrations/, wiki/, screenshots/
├── scripts/                     # backup.sh, restore.sh, deploy.sh, seed, schema migration
├── e2e/                        # Playwright specs (auth.setup.ts, smoke, comprehensive...)
├── __tests__/                  # Jest: admin, api, components, email, integration, lib, middleware, utils
├── apps/
│   ├── api/                    # Fastify backend (self-hosted mode)
│   │   └── src/ routes, middleware (cors, errorHandler, auth, rateLimit), validation (Zod), types, utils
│   ├── mobile/                 # Planned mobile app
│   └── web/                    # (legacy/alt web)
├── packages/
│   ├── types/                  # @giapha-os/types
│   └── api-client/             # @giapha-os/api-client SDK
├── Caddyfile                    # Reverse proxy + auto HTTPS (self-hosted)
├── docker-compose.yml          # caddy, app, cron, postgres, minio, minio-init
├── Dockerfile                   # Multi-stage (deps → builder → runner), Node 20 Alpine, startup.sh runs prisma db push
├── docker-compose.override.yml  # dev overrides (postgres :5433, app :3000)
├── vercel.json                  # Crons: reminders 7AM UTC, purge-families 2AM UTC
├── eslint.config.mjs, jest.config.js, postcss.config.mjs
└── pnpm-workspace.yaml
```

**Two API systems (IMPORTANT):**
| Mode | API Layer | Auth | Database |
|------|-----------|------|----------|
| Cloud (Vercel) | Next.js API Routes `app/api/v1/*` | Supabase Auth + JWT cookie | Supabase Postgres (RLS) |
| Self-hosted (Docker) | Fastify `apps/api/` | Local JWT (`lib/auth/local-auth.ts`) | Prisma + Postgres |

**Database Access Pattern:** Use the **Prisma Adapter** (`lib/db/`) in BOTH modes — `getDb().from("persons").select("*").eq("branch_id", id).execute()`. No `utils/supabase/` dir; single exception: `app/memorial/[id]/page.tsx` uses `@supabase/supabase-js` directly (public read-only).

## 4. Conventions (from CLAUDE.md, AGENTS.md)
- **Two-mode parity:** Code must work in both Cloud (Supabase/RLS) and Self-hosted (Prisma/local-JWT/MinIO/Redis). Use the `lib/db` adapter, not raw client branches.
- **Server Components by default**; `'use client'` only for browser state/effects/handlers.
- **i18n (next-intl):** ALWAYS add keys to **all three** locale files (`messages/vi.json`, `en.json`, `zh.json`). Never hardcode user-facing strings.
- **Language:** Respond in **Vietnamese with diacritics** (tiếng Việt có dấu). Commit messages, code comments, variable/function/file names in **English**.
- **Database changes:** Update `docs/schema.sql`, create migration in `docs/migrations/`, AND update `types/index.ts` together.
- **Lunar dates:** Store BOTH solar and lunar dates in DB (avoid recalculation). Use `lunar-javascript`.
- **Path aliases:** `@/*` → root, `@giapha-os/types` → `packages/types/src`, `@giapha-os/api-client` → `packages/api-client/src`.
- **Naming:** Follow TS strict; server/client components split; ESLint allows `_`-prefixed unused args and currently permits `any` (avoid broad escapes).
- **Commit:** `type: description (#issue)` — feat/fix/docs/refactor/chore/perf/test. Branches: `feature/issue-N-desc`, `bugfix/issue-N-desc`, `docs/desc`.
- **Tests:** Jest in `__tests__/` (grouped by feature), Playwright in `e2e/`. Helpers in `__tests__/utils.ts`.
- **Security:** Never commit secrets. Local: `.env.local`; browser values must be `NEXT_PUBLIC_*`.

## 5. Local Dev Setup
```bash
cd /home/dev/giapha-os

# Install (pnpm 10.31.0+ required)
pnpm install                # sharp/unrs-resolver in trustedDependencies (post-install hooks run)

# Env — copy & fill
cp .env.example .env       # then fill JWT_SECRET, MINIO_*, etc.
# Self-hosted: AUTH_PROVIDER=local, DB_PROVIDER=prisma, STORAGE_PROVIDER=minio

# Prisma (self-hosted api service)
cd apps/api && npx prisma generate && npx prisma db push   # build prebuild also does this

# Run (root Next.js app)
pnpm dev                    # http://localhost:3000

# Quality gates
pnpm lint                   # eslint . --ext .ts,.tsx,.js,.jsx --max-warnings=0
pnpm test                   # jest
pnpm test:coverage         # 45% branches / 50% funcs-lines-statements
pnpm test:e2e              # playwright
pnpm build                  # prebuild: cd apps/api && npx prisma generate
```

## 6. Web Development Patterns
**Add a REST endpoint** (Cloud mode) `app/api/v1/<resource>/route.ts` or sub-path `[id]/route.ts`. Validate with Zod. Read auth from `X-User-*` headers set by `middleware.ts`.

**Add a Fastify route** (Self-hosted) in `apps/api/src/routes/` with Zod validation in `apps/api/src/validation/` and JWT auth middleware.

**Database access:** always `getDb().from("table").select(...).eq("col", val).execute()` via `lib/db` adapter. Routes `/api/v1/*` mirror Fastify endpoints.

**Add a dashboard page** under `app/dashboard/<module>/page.tsx` (Server Component). Protected by `middleware.ts` (PUBLIC_ROUTES / ADMIN_ROUTES / EDITOR_ROUTES).

**Add translations:** add key to `messages/vi.json`, `en.json`, `zh.json`. Use next-intl `useTranslations`.

**Export/Import (v1.9+):** `app/api/v1/export` (JSON, CSV, GEDCOM 7.0, PDF, SVG), `import/` (GEDCOM). Components `DataImportExport.tsx`, `FamilyBookExport.tsx`. 40+ person fields.

**Kinship/Fengshui/TuVi:** logic in `utils/kinshipHelpers.ts`, `lib/fengshui/` (batTrach, laBan, amduong, ansao, diaban, thienban), `lib/tuvi/`. Kinship handles up to 9 ancestor / 8 descendant levels.

## 7. Mobile Development (`apps/mobile/`)
Planned mobile app directory exists (`apps/mobile/`) but is not yet implemented. No build/run instructions yet. Coordinate with the root Next.js PWA/responsive layout for now.

## 8. Testing
- **Jest (unit/integration):** `pnpm test`. Config `jest.config.js`. `__tests__/` subdirs: admin, api, components, email, integration, lib, middleware, utils. Setup `__tests__/setup.ts`; helpers `__tests__/utils.ts` (mock requests/users/JWTs/Supabase). Coverage thresholds enforced (45/50/50/50).
- **Playwright (E2E):** `pnpm test:e2e`. Specs in `e2e/` (18+): `auth.setup.ts`, `smoke.spec.ts`, `comprehensive-test.spec.ts`, `dashboard.spec.ts`, etc. UI mode: `pnpm test:e2e:ui`.
- **Lint:** `pnpm lint` with **zero warnings allowed**.

## 9. Deployment & Publishing
**Cloud (Vercel, default):**
- Deploy via Vercel button / git. Needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`.
- `vercel.json` crons: reminders `7 AM UTC`, purge-families `2 AM UTC`.
- First registered user becomes **admin**; later users default **member**.

**Self-hosted (Docker, default for this repo):**
```bash
cp .env.example .env && edit .env     # AUTH_PROVIDER=local, DB_PROVIDER=prisma, STORAGE_PROVIDER=minio
docker compose up -d                  # caddy, app, cron, postgres, minio, minio-init
docker compose logs -f app
docker compose exec postgres psql -U giapha -d giapha_os
```
- `Dockerfile`: multi-stage Node 20 Alpine; `startup.sh` runs `prisma db push` on boot; `DOCKER_BUILD=1` enables standalone output.
- `Caddyfile`: reverse proxy + Let's Encrypt auto-HTTPS; strips `/storage` prefix → MinIO `minio:9000`.
- `docker-compose.override.yml`: dev overrides (postgres `:5433`, app `:3000`).
- MinIO buckets auto-created by `minio-init`: `avatars`, `photos` (public download), `documents`.

## 10. Common Pitfalls (real, from CLAUDE.md "Critical Gotchas")
1. **Missing `JWT_SECRET` in production** → build throws. Set 64+ char random hex (`openssl rand -hex 32`).
2. **Redis must be running** for token revocation on signOut (self-hosted); graceful fallback if offline.
3. **Only `NEXT_PUBLIC_*` env vars** reach browser code.
4. **Kinship calculation** supports only up to 9 ancestor / 8 descendant levels.
5. **Pre-build step** runs `cd apps/api && npx prisma generate` — Prisma client must be generated before `pnpm build`.
6. **Cron endpoints** require `CRON_SECRET` env var.
7. **RLS mode** requires `app.current_user_id` and `app.current_user_role` PostgreSQL context.
8. **Self-hosted `.env`:** read `.env.example` for all required vars (`AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`, MinIO keys, CORS origins).
9. **Docker build:** set `DOCKER_BUILD=1` to enable Next.js standalone output.
10. **`ignoreScripts`** skips `sharp`/`unrs-resolver` — they are in `trustedDependencies` so post-install hooks still run.
- **i18n key drift:** adding a string in one locale file only breaks parity — always update vi/en/zh.
- **Two API divergence:** Cloud `app/api/v1` vs Self-hosted Fastify `apps/api` — keep both in sync.
- **DB adapter misuse:** don't use raw Supabase client except the one allowed memorial exception; use `getDb()`.
- **Lunar date storage:** must store both solar + lunar; recomputation causes errors.
