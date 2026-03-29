# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Gia Phả OS is a Vietnamese family tree (genealogy) management app built with Next.js 16, React 19, TypeScript, Supabase, and Tailwind CSS 4. It supports multi-generational records, Vietnamese kinship calculations, grave management, and AI bot integration. Deployed on Vercel.

## Common Commands

```bash
pnpm install                    # Install dependencies (pnpm 10.31.0 required)
pnpm dev                        # Dev server at http://localhost:3000
pnpm build                      # Production build (runs prisma generate first)
pnpm lint                       # ESLint (0 warnings allowed)
pnpm test                       # Jest tests
pnpm test -- --testPathPattern="path/to/test"  # Run a single test file
pnpm test:watch                 # Watch mode
pnpm test:coverage              # Coverage report (70% threshold)
```

## Architecture

### Tech Stack
- **Framework:** Next.js 16 App Router with React 19 Server Components
- **Language:** TypeScript (strict mode)
- **Database:** Supabase (PostgreSQL + Auth + Storage + RLS)
- **Styling:** Tailwind CSS 4 via `@tailwindcss/postcss`
- **i18n:** next-intl (vi, en, zh) — translations in `messages/{vi,en,zh}.json`
- **Visualization:** D3.js (family tree), Leaflet (cemetery maps)
- **Package manager:** pnpm 10.31.0 with workspaces

### Monorepo Structure
- `apps/api` — Backend API (Prisma + Node.js)
- `apps/web` — Frontend (mirrors root Next.js app)
- `apps/mobile` — Mobile (planned)
- `packages/types` — Shared TypeScript types
- `packages/api-client` — API client SDK

### Key Directories
- `app/` — Next.js App Router pages and API routes
- `app/dashboard/` — Protected routes (members, lineage, events, settings, etc.)
- `app/api/v1/` — Public REST API (36+ endpoints, requires auth)
- `app/api/cron/` — Cron jobs (reminders, triggered by Vercel Cron with `CRON_SECRET`)
- `app/api/telegram/`, `app/api/zalo/` — Bot webhooks
- `components/` — React components (50+)
- `utils/supabase/` — Supabase client factories (`client.ts` for browser, `server.ts` for SSR)
- `utils/kinshipHelpers.ts` — Vietnamese kinship term calculation
- `types/index.ts` — All TypeScript type definitions
- `docs/schema.sql` — Full database schema (40+ tables)
- `docs/migrations/` — Schema migration files

### Authentication & Authorization
- Supabase Auth with email/password; JWT stored in cookies
- Middleware (`app/middleware.ts`) validates JWT and enforces route guards
- Three roles: **admin** > **editor** > **member**
- First registered user auto-becomes admin
- All tables use Row-Level Security (RLS) policies
- API routes require `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS

### Supabase Client Usage
```typescript
// Browser/Client Component:
import { createClient } from '@/utils/supabase/client'
// Server Component / Server Action:
import { createClient } from '@/utils/supabase/server'
```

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

## Ngôn ngữ giao tiếp

- **Luôn trả lời bằng tiếng Việt có dấu** (Vietnamese with diacritics)
- Commit messages và code comments giữ tiếng Anh
- Tên biến, hàm, file giữ tiếng Anh

## Critical Gotchas

1. **Missing `SUPABASE_SERVICE_ROLE_KEY`** causes API routes to return 500 errors
2. **RLS policies** must match exact role strings ('admin', 'editor', 'member') — mismatches silently block queries
3. **Only `NEXT_PUBLIC_` prefixed env vars** are available in browser code
4. **Kinship calculation** handles up to 9 ancestor / 8 descendant levels only
5. **Pre-build step** runs `cd apps/api && npx prisma generate` — Prisma client must be generated before build
6. **Cron endpoint** `GET /api/cron/reminders` requires `CRON_SECRET` env var — missing value causes 401 errors on scheduled reminder processing
7. **Backup scripts** in `scripts/` directory — run manually or via cron for database backups; ensure `SUPABASE_SERVICE_ROLE_KEY` is set
