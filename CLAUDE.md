# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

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
pnpm verify                     # Every release check on this machine: lint, translations, tests, build, real DB, browser (no CI service)
pnpm test:e2e                   # Playwright browser tests (baseURL: http://localhost:8765)
pnpm test:e2e:ui                # Playwright with UI mode
```

### API Service (apps/api)
```bash
cd apps/api
pnpm dev         # Dev server with tsx watch
pnpm build       # TypeScript compile to dist/
pnpm start       # Run compiled server
pnpm db:migrate  # Prisma migrate dev
pnpm db:push     # Prisma db push
pnpm db:seed     # Seed database
```

## Architecture

### Tech Stack
- **Framework:** Next.js 16 App Router with React 19 Server Components
- **Language:** TypeScript (strict mode)
- **Database:** PostgreSQL via Prisma and the shared database adapter
- **Auth:** Local JWT via `jose`, bcrypt password hashes, and Redis token revocation
- **Storage:** MinIO/S3 or local filesystem (`STORAGE_PROVIDER=minio|local`)
- **Styling:** Tailwind CSS 4 via `@tailwindcss/postcss`
- **i18n:** next-intl (vi, en, zh) — translations in `messages/{vi,en,zh}.json`
- **Visualization:** D3.js (family tree), three.js with @react-three/fiber and drei (3D cemetery and tree), Leaflet (cemetery maps), Recharts (stats)
- **Image processing:** sharp (avatar resize)
- **Email:** Resend
- **Push notifications:** Firebase Cloud Messaging
- **Package manager:** pnpm 10.31.0 with workspaces
- **Monorepo orchestration:** Turborepo (`turbo.json`)

### Deployment Modes
- **Vercel:** Next.js API routes with PostgreSQL/Prisma, local JWT, and configured object storage.
- **Docker:** `docker-compose.yml` with Caddy reverse proxy, local JWT auth, Prisma ORM, MinIO/S3 storage, and Redis for token revocation. Set `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`.

### Monorepo Structure (pnpm workspace)
```
root/           ← Main Next.js 16 app (App Router)
apps/api/       ← Prisma-backed Fastify API service (self-hosted mode)
apps/mobile/    ← Mobile app (prototype with mock data; phones use the installable web app)
apps/web/       ← Additional web entry (planned)
apps/zalo/      ← Zalo integration (planned)
packages/types/ ← Shared TypeScript types (@giapha-os/types)
packages/api-client/ ← API client SDK (@giapha-os/api-client)
```

### Key Directories
- `app/` — Next.js App Router pages and API routes
  - `app/dashboard/` — Protected routes (members, lineage, events, graves, stats, timeline, calendar, fengshui, tuvi, gallery, map, cemetery-map, kinship, announcements, branches, families, family-events, history, settings, users, invitations, preferences, data)
  - `app/api/v1/` — REST API (persons, family, auth, admin, export/import, stats, notifications, branches, places, provinces, wards, events, fengshui, graves, invitations, members, relationships, calendar, gallery, sync, upload, activity-feed, docs)
  - `app/api/cron/` — Cron jobs (reminders, purge-families, triggered by Vercel Cron with `CRON_SECRET`)
  - `app/api/telegram/`, `app/api/zalo/` — Bot webhooks
  - `app/f/[slug]/` — Family branch public routes
  - `app/families/` — Multi-family management (new, join, community)
  - `app/community/` — Community hub
  - `app/memorial/` — Public memorial pages
  - `app/actions/` — Server Actions (member, user, data)
- `components/` — React components (60+)
  - `components/navConfig.ts` — the one menu definition (sections, areas, tabs) behind `DesktopSidebar`, `BottomNav`, `MobileSidebar` and `SectionTabs`
  - `components/graves/`, `components/tree3d/` — grave management and 3D scenes; `components/three/SceneFrame.tsx` holds every 3D scene (WebGL check, fallback, loading). The CSP only allows own files: put textures in `public/textures/`, do not use drei's CDN presets. `lib/graves/design.ts` reads how a family laid out its tomb area (`cemeteries.design`) and one tomb (`grave_records.tomb_options`); missing values keep the usual look. `lib/graves/visitors.ts` keeps who is in a cemetery now (Redis, seconds only, shown by own choice)
- `lib/` — Shared logic (auth, api, calendar, db, fengshui, graves, kinship, tree3d, plan, redis, settings, storage, analytics, tuvi)
- `utils/` — Utility functions (kinship helpers, date helpers, CSV, GEDCOM, tree helpers, canChi, format, privacy, activityLogger, auditLog, familyAuth, email, bot integrations)
- `hooks/` — Custom React hooks (useJWT, usePanZoom)
- `scripts/` — Operational scripts (backup.sh, restore.sh, deploy.sh, seed scripts, schema migration)
- `types/` — Root-level TypeScript types (mirrors `packages/types` for root app)
- `i18n/` — next-intl configuration (request.ts, routing.ts)
- `docs/schema.sql` — Full database schema, generated by `scripts/generate-schema-sql.sh` from the Prisma schema
- `docs/migrations/` — Schema migration files (30+ SQL files)
- `prisma/` — Prisma schema and migrations (self-hosted mode, symlink to `apps/api/prisma`)
- `e2e/` — Playwright end-to-end tests (one file per area)
- `__tests__/` — Jest tests (unit + integration, organized by feature)

### Fastify API Backend (`apps/api/`)
Separate backend service for self-hosted mode, independent of Next.js API routes.

**Structure:**
- `apps/api/src/routes/` — REST endpoints: auth (register, login, refresh, logout, forgot/reset password, me), persons, relationships, branches, settings, stats, photos, events, graves, invitations, notifications, telegram-bot, admin
- `apps/api/src/middleware/` — cors, errorHandler, auth (JWT verification), rateLimit
- `apps/api/src/validation/` — Zod schemas for request validation
- `apps/api/src/types/` — Shared types with `@giapha-os/types`
- `apps/api/src/utils/` — Helper functions

### Two API Systems (Important Distinction)

| Mode | API Layer | Auth | Database |
|------|-----------|------|----------|
| **Vercel** | Next.js API Routes (`app/api/v1/*`) | Local JWT in cookies/headers | Prisma + PostgreSQL |
| **Docker** | Fastify Server (`apps/api/`) | Local JWT (`lib/auth/local-auth.ts`) | Prisma + PostgreSQL |

Both expose similar `/api/v1/*` endpoints. Next.js middleware forwards auth headers for self-hosted mode.

### Multi-Family Architecture
Each family gets its own isolated branch with slug-based routing (`/f/[slug]`). Family roles: owner > admin > editor > member. Families can have a public community page. Invitations system manages member onboarding.

### Authentication & Authorization
- **All modes:** Local JWT auth via `jose`; access tokens use cookies/headers and refresh tokens are hashed in PostgreSQL
- **Authorization:** PostgreSQL RLS context and application checks enforce data permissions
- **Self-hosted mode:** Redis supports token revocation on logout

- Migration-only import scripts remain under `scripts/legacy/supabase-import/`; they are not runtime dependencies.
- **Middleware** (`proxy.ts`, the Next.js 16 name) validates JWT and enforces route guards (PUBLIC_ROUTES, ADMIN_ROUTES, SUPER_ADMIN_ROUTES)
- **Two role levels:** family role (`auth.userRole`: owner > admin > editor > member) and platform role (`auth.profileRole`: super_admin, admin, editor, member). Check them with `utils/api/permissions.ts` (API) and `utils/auth/family-access.ts` (server pages/actions)
- **Redis** used for token revocation on logout (self-hosted mode)
- Closed registration (`lib/settings/registration.ts`) holds for the register route and for new Google/Facebook accounts (`lib/auth/social-account.ts`); a valid invitation still gets in
- Show failures with `utils/readableError.ts`: API routes answer in English
- Ended tokens: `lib/auth/revocation.ts` (one on sign-out, all on a new password). One's own password: `lib/auth/password.ts`; accounts from Google have `has_password = false` until one is chosen
- API routes verify the token with `verifyAuth`; never trust `x-user-*` headers in an API route, the proxy does not run there

### Database Adapter Pattern (`lib/db/`)
Database adapter wrapping Prisma:
- `types.ts` — Interface definitions (QueryBuilder, InsertBuilder, etc.) for the shared query chain API
- `prisma-adapter.ts` — Prisma implementation. Maps 40+ snake_case table names to Prisma camelCase models
- `prisma-client.ts` — Prisma client singleton
- Usage: `getDb().from("persons").select("*").eq("branch_id", id).execute()`
- All runtime DB access goes through the adapter
- `getDb()` without arguments sees **every** family. Use `getDb(tenantScope(auth))` in API routes and `getActiveFamilyDb()` in pages/actions
- `tenant-scope.ts` — how each table belongs to a family; a new family-owned table must be registered there
- `model-metadata.ts` — column/field names, JSON and date conversion from Prisma metadata
- Migration-only vendor import scripts are isolated under `scripts/legacy/supabase-import/`.

### One person in two families
- `lib/family/kin.ts`: each family keeps its own record; a `family_links` row of type `same_person` says they are the same one. `bringIn` adds, `passOn` carries corrected facts (`FACTS`) over; only between families the caller may edit. `components/relatives/Elsewhere.tsx` is the search shown wherever a relative is chosen

### Proposals and who an account is
- `lib/proposals/`: members propose (`person_proposals`, kind `edit` or `self`), editors decide at `/dashboard/proposals`. `fields.ts` holds what can be proposed. Every change to a person's record goes through `lib/persons/update.ts` (history, other families, webhooks)
- An account is linked to a person only by `claimPerson` (`components/account/WhoAmI.tsx`) or a platform admin; never write `linked_person_id` elsewhere
- New pages use `components/PageFrame.tsx` (one title, three widths) and `PageSection`; `components/PageState.tsx` for loading and failure
- Dates are shown with `useDates()` or `getDates()` (`day`, `moment`; Viet Nam time, the style the reader chose at `/dashboard/preferences`), not with `toLocaleDateString`. Words for relatives come from `kinshipTermsFor(familyId, userId)`

### Dashboard and feed
- `lib/dashboard/overview.ts` counts a family; `components/dashboard/FamilyBoard.tsx` shows it on `/dashboard` and `/f/[slug]/dashboard`
- `lib/feed/`: `posts.ts` is the only place that decides who may see a post (private groups, hidden posts): use `findPosts`/`findPost` in every route. `activity.ts` derives what was done from the tables themselves, nothing is logged for it. `GET /api/v1/feed`, `/feed/live` (asked every 25 s by `components/social/NewsFeed.tsx`)
- `lib/events/replies.ts`: who comes to a day of the family (`event_replies`: subject and date), shown by `components/events/ReplyBar.tsx`. `lib/dashboard/onThisDay.ts` finds what happened on this day. At most `PINNED` posts of a family stay at the top

### Branches, statistics, backup
- `lib/branches/`: `summary.ts` counts and finds the line of a root person (`lineOf`), `members.ts` is the only way to move people between branches (`setBranch`, with history)
- `lib/stats/charts.ts` counts for the charts (`components/stats/Chart.tsx`, colours checked for colour blindness), `checks.ts` finds what cannot be right, who is honoured for age, and ancestors' names
- `lib/backup/compare.ts` says what a restore would change (`POST /api/v1/backup?check=1`)

### Notifications
- `lib/notifications/tell.ts` is the only way to tell users something (bell, phone, what they muted, `once`). Kinds and groups: `utils/notices.ts`; words: `notifications.told.<kind>` of the messages, put together when read. `days.ts` tells members about coming days from the reminders cron

### Choosing from long lists
- People, places, cemeteries and branches are chosen with `components/SearchSelect.tsx` (search without accents, `peopleChoices`), not with a plain `<select>`; compare typed text with `toPlain` (`utils/plain.ts`)

### Path Aliases (tsconfig.json)
- `@/*` → project root
- `@giapha-os/types` → `packages/types/src`
- `@giapha-os/api-client` → `packages/api-client/src`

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

## Design System — Heritage Modern

**Primary colors:** Teal/Jade (`teal-600` `#0d9488`), Amber/Gold (`amber-500` `#f59e0b` for CTAs only)  
**Neutral:** Stone warm scale (`stone-50` → `stone-950`)  
**Semantic:** emerald-600 success, amber-600 warning, rose-600 error, teal-600 info  
**Icons:** @phosphor-icons/react (Duotone weight), 142 files migrated from Lucide  
**Typography:** Playfair Display (headings), Inter (body), JetBrains Mono (mono)  
**Gender dots:** Emerald (♂), Rose (♀), Stone (unknown)

## Testing

### Jest (unit/integration)
- Location: `__tests__/` with subdirs: admin, api, components, email, integration, lib, middleware, utils
- Setup: `__tests__/setup.ts`
- Helpers: `__tests__/utils.ts` (mock requests, users, JWTs)
- Coverage thresholds: 45% branches, 50% functions/lines/statements
- Test files: `*.test.ts` or `*.test.tsx`

### Playwright (e2e)
- Location: `e2e/*.spec.ts`
- `auth.setup.ts` — authentication setup
- `smoke.spec.ts` — critical path tests
- `tenant-isolation.spec.ts` — no data of one family reaches another
- `graves.spec.ts` — graves, 3D scenes and the phone menu
- Base URL: `http://localhost:8765` (configured in `playwright.config.ts`)
- Web server command: `PORT=8765 pnpm start`

## Ngôn ngữ giao tiếp

- **Luôn trả lời bằng tiếng Việt có dấu** (Vietnamese with diacritics)
- Commit messages và code comments giữ tiếng Anh
- Tên biến, hàm, file giữ tiếng Anh

## Deployment (Self-hosted on go7s.net)

**Production URL:** `https://giapha.go7s.net` (via Coolify Proxy / Traefik v3.6)  
**Coolify server:** `10.20.10.100` (Proxmox LXC, 5GB RAM)  
**Registry:** `ghcr.io/minhtuancn/giapha-os:sha-<commit>` (multi-stage Docker, built by GitHub Actions)  
**Database:** PostgreSQL 16, Prisma ORM  
**Cache:** Redis 7, MaxMemory 256MB  
**Object storage:** MinIO, port 9000 internal  
**Cron:** Alpine container with crond  
- `reminders`: daily 07:00 UTC  
- `purge-families`: daily 02:00 UTC  
- `health-check`: every 5 minutes (probes `/api/health/live` + `/api/health/ready`)

**Health probes:** `/api/health/live` (liveness), `/api/health/ready` (readiness: DB + Redis)  
**Required env:** `JWT_SECRET`, `CRON_SECRET`, `MINIO_SECRET_KEY`, `REDIS_PASSWORD`

### Deployment Workflow
1. Merge to `main`: GitHub Actions ("Docker Build") publishes `ghcr.io/minhtuancn/giapha-os:sha-<full commit>`.
2. Take a backup first: `docker exec backup-kyq3nw6wgj18iwhpws6jbard sh /run.sh` on `10.20.10.100`.
3. In Coolify (project GiaPhaOS, service giapha-os), set the image of `app` to that tag, in step with `docker-compose.coolify.yml`, and restart the service.
4. Verify: `curl -s https://giapha.go7s.net/api/health/ready`

## Security Checklist

- No hardcoded secrets in codebase (test placeholders only: `sk-test`, `sk-abcdef...`)
- `.gitignore` covers `.env*`, `.next/`, `node_modules/`, `*.tar.gz`, `*.tsbuildinfo`
- `pnpm audit --audit-level=high` must pass; `pnpm verify` runs it
- All env vars via Coolify database (encrypted), not committed

## Database Schema (40+ Tables)

### Core Tables
| Table | Purpose |
|-------|---------|
| `persons` | Family members (core entity). Stores solar + lunar dates, extended profile |
| `relationships` | Links between persons: marriage, biological_child, adopted_child, step_parent, sibling, half_sibling, godparent |
| `branches` | Chi / Nhánh divisions within a family tree |
| `profiles` | Application user profiles linked to local `auth_users` |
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
- `provinces`, `wards` — not read by the app; the list of provinces and communes is `data/places/vietnam.json` (`lib/places/`, renewed with `node scripts/update-places.mjs`), and address fields use `components/PlaceInput.tsx`
- Cemetery directory: `data/places/cemeteries.json` (OpenStreetMap, ODbL; `lib/places/cemeteries.ts`, renewed with `node scripts/update-cemeteries.mjs`); add places known only by commune to `cemeteries-known.json`. Coordinates and map links are read by `lib/places/coordinates.ts` through `components/CoordinateInput.tsx`
- `kinship_terms` — Vietnamese kinship vocabulary
- `user_preferences` — Per-user UI preferences (default branch, tree mode, etc.)
- `family_settings` — Per-family configuration
- `auth_users`, `auth_sessions` — Local auth (self-hosted mode)

### Drawing cemeteries on the map
- `lib/graves/drawing.ts`: shapes in metres (`drawing` of `cemeteries` and `cemetery_sites`), saved as changes put on the current drawing, so nobody overwrites others. `components/graves/MapEditor.tsx` edits, `DrawnShapes.tsx` shows; `lib/graves/found.ts` matches graves with a position to a cemetery. `grave_records.facing` turns a tomb on the map
- `lib/graves/world.ts` turns a drawing and graves with a position into metres on the ground (`buildWorld`; x east, z south) for `components/graves/MapWorld.tsx`, the 3D of `/nghia-trang/[id]` and of a family's cemetery. `scene/MapScene.tsx` builds it: tombs near the viewer in full, the others instanced (`PlainTombs`). Sky, meadow and trees of every cemetery scene are in `scene/Nature.tsx`, drawn in code without files

### Visits and letters
- `lib/graves/visit.ts`: what can be brought to a grave (`grave_tributes`, kind and offering) and what lies there now; `occasion.ts` picks the occasion, the words are `visitWords.*` of the messages. `components/graves/VisitPanel.tsx` for the family and for guests of a memorial page. `lib/kinship/myWord.ts`: what the reader calls a person
- `lib/letters/`: letters to the dead (`person_letters`), read by their writer alone unless shared; no model reads or answers them, and backups leave them out
- `lib/places/open-map-service.ts` asks OpenStreetMap from the server; `here.ts` reads the position of the device

### Grave care given to others (`lib/care/`)
- `care_workers`, `care_jobs`, `care_reports`: a worker needs no account, whoever holds the `token` of a job (`/cham-soc-mo/[token]`, `POST /api/v1/care/[token]`) answers and sends photos. `values.ts` says which step may follow which (`stepFrom`), `server.ts` moves a job on only from where it was read. Prices, phones and links are for editors only
- `lib/pay/vietqr.ts` makes VietQR codes without any service; money goes straight to the receiver, never through the app

### Money of the site (`lib/payment/`)
- `orders.ts` settles an order once, whoever confirms it; `transfers.ts` holds bank transfers (`provider: bank`): the payer gets the words of the transfer, says it was sent, the super admin confirms at `/admin/subscriptions`. `plan: support` belongs to no family and unlocks nothing. The receiving account is `system_settings.payments`
- `overview.ts` and `report.ts` count income and referrers for the super admin only. `lib/referral.ts`: `profiles.referral_code`, `referred_by` (link `/gioi-thieu/[code]`, or whoever invited); users see how many they brought, never who

### Shared cemeteries (`lib/sites/`)
- `cemetery_sites` belong to no family; an area of a family (`cemeteries.site_id`) lies in one, and its graves are then public at `/nghia-trang/[id]`. `lib/sites/server.ts` reads across families and picks what may leave (never names of the living, notes or contacts); `rights.ts` says who decides
- Everything users send in goes through `site_proposals` (`contribute`, `decide`); `site_graves` holds people who are in no tree, `site_posts` the notice board, `site_photos` the photos (`POST /api/v1/sites/[siteId]/photos`; `lib/photos/facts.ts` reads place and day in the browser, `prepare.ts` stores a picture upright and without metadata; use it for every new upload). `lib/ocr/readStone.ts` reads a headstone: family's service, family's model, then the `tesseract` program of the image. Plan of the next steps: `docs/superpowers/specs/2026-12-29-shared-cemeteries-design.md`

### Migration Files (`docs/migrations/`)
30+ ordered SQL migrations from v1.7.1 to v2.7.1:
- `v1.7.1_custom_events_lunar.sql` → `v1.9.5_custom_events_fk.sql` — Core feature evolution
- `v2.0.0-multi-family.sql` — Multi-family branch support
- `v2.2.0-admin-units.sql` — Vietnamese admin units, AI usage, kinship terms
- `20260601_rls_policies.sql` — RLS policy updates
- `20260604_community_db.sql` — Community features
- `20260604_system_settings.sql` — System settings foundation
- `v2.7.0_webhooks.sql` — Webhooks
- `v2.7.1_grave_maintenance_reminders.sql` — Grave maintenance reminders

### Fengshui Module (`lib/fengshui/`)
Vietnamese fengshui calculations for grave/direction:
- `batTrach.ts` — Bát Trạch: cung phi and the eight stars (du niên) between a person and a direction
- `laBan.ts` — the 24 mountains of a compass degree

### Tu Vi Module (`lib/tuvi/`)
Vietnamese horoscope: `ansao.ts` draws a chart, `yNghia.ts` explains it, `tuoi.ts` compares ages and judges building years. `xemNgay.ts` judges days, years, matching ages and work; `luanGiai.ts` turns what was reckoned into a question for the assistant (`POST /api/v1/ai/fortune`; no name, no date of birth).

### Plan / Billing (`lib/plan/`)
SaaS subscription model with Free/Pro tiers:
- `limits.ts` — Per-tier limits (max members, storage, features)
- Functions: `getPlanTier()`, `checkMemberLimit()`, `checkGenerationLimit()`

## Additional Architecture Details

### Export/Import Features (v1.9+)
- **Export formats:** JSON, CSV, GEDCOM 7.0, PDF, SVG
- **Import:** GEDCOM 7.0
- 40+ person fields, graves, events included
- API: `app/api/v1/export/`, `app/api/v1/import/`
- Components: `components/DataImportExport.tsx`, `components/publish/` (printed genealogies: book, tree, list; `lib/publish/compose.ts` lays out the sheets, `draw.ts` turns them into the preview, the PDF and pictures)

### AI Bot Integration
- **Telegram:** reading commands and questions in the branch's group
- **Zalo OA:** Webhook-based, HMAC-SHA256 verified
- **Assistant** (`lib/assistant/`, `components/assistant/`): `tools.ts` holds what the model may read and propose; nothing is saved by the model, the user confirms cards that call the normal API. Model order: family key, `LOCAL_AI_*`, platform service (names of living people hidden). Try a model with `scripts/try-assistant.ts`
- Changes of many people: `lib/assistant/group.ts` finds whom a condition means (`choose`), the tools `propose_group_change` and `propose_changes` make one card of rows (`before` and `fields`), `POST /api/v1/persons/corrections` (`lib/persons/updateMany.ts`) writes each only if it still says `before`; undo sends the same rows the other way round
- `lib/assistant/slash.ts` names the slash commands, `commands.ts` answers those that only read (no model, no quota); `suggestions.ts` what to ask on a page; `memory.ts` what a user asked to keep in mind (`assistant_memories`, never sent to the outside service); `usage.ts` the counts at `/admin/ai-settings`. `peopleMeant` resolves "tôi" and "người này"
- **MCP** (`app/api/mcp/`): the reading tools of `lib/assistant/tools.ts` for outside AI apps. Keys: `utils/api/keyManager.ts` (`takeApiKey`), made at `/dashboard/settings/connections`
- **Family model** (`lib/assistant/own.ts`): a private address works only when the super admin entered the same origin (`operatorAddresses`, `utils/publicFetch.ts`). Short texts (biography, relationship) go through `lib/assistant/write.ts`
- **Branch bots** (`lib/bot/`): `settings.ts` saves (token sealed), `answer.ts` answers only the group entered, from the bot's own family, with the family's assistant
- **Shared models** (`lib/assistant/platform.ts`): address, model and encrypted key set at `/admin/ai-settings`, before `LOCAL_AI_*`
- **AI Chat:** Supports OpenAI, Anthropic, OpenRouter, LiteLLM — BYOK (Bring Your Own Key)
- **Multi-channel notifications:** Email (Resend), Firebase push, branch bots, and the Telegram group and Zalo webhook of each family (`lib/notifications/channels.ts`, set by its admin at `/dashboard/settings`, stored encrypted)
- **Cron reminders:** Daily at 7 AM UTC via cron container (`/api/cron/reminders`)

### Public Screenshots
- `public/giapha-*.png` — App screenshots (about, community, dashboard, events, homepage, members, settings, stats, timeline, tree)
- `public/view-screenshots.html` — Gallery viewer

## Middleware Route Protection (`proxy.ts`)
- **PUBLIC_ROUTES**: /login, /setup, /offline, /missing-db-config, /public, /join, /memorial, /groups, /about, /docs, /families, /community, /gia-pha-cong-khai, /p, /forgot-password, /reset-password
- **ADMIN_ROUTES**: /dashboard/users, /dashboard/settings/bots
- **SUPER_ADMIN_ROUTES**: /admin
- Family-level permissions are checked by each page, not by the proxy
- Validates JWT token from Authorization header or `access_token` cookie
- Checks Redis blacklist for revoked tokens (graceful fallback if Redis offline)
- Verifies `is_active` and `account_status` from profiles table
- Sets `x-user-id`, `x-user-email`, `x-user-role` headers for downstream routes
- Matcher excludes API, _next, static, public, and auth pages

## Conventions

- **Commit messages:** `type: description (#issue)` where type is feat/fix/docs/refactor/chore/perf/test
- **Branches:** `feature/issue-N-description`, `bugfix/issue-N-description`, `docs/description`
- **Components:** Server Components by default; `'use client'` only when needed
- **Code style:** TypeScript strict mode. ESLint allows `_`-prefixed unused args and currently permits `any` — do not add broad type escapes (`as any`, `@ts-ignore`) unless unavoidable.
- **Translations:** Always add keys to all three locale files (vi, en, zh). Each file has ~2,463 keys with **alphabetical key ordering** and **2-space indentation**, and must stay at **zero missing / orphan / empty** keys across all locales. Preserve brand names (Gia Tộc Số, API Key, OpenAI, etc.) verbatim. Use `useTranslations` for client components.
- **Database changes:** Edit `apps/api/prisma/schema.prisma`, run `scripts/generate-schema-sql.sh`, create migration in `docs/migrations/`, update `types/index.ts`
- **Lunar dates:** Always store both solar and lunar dates in DB to avoid recalculation errors
- **Tests:** Jest unit tests in `__tests__/` (grouped by feature, e.g. `__tests__/utils/privacy.test.ts`, `__tests__/api/v1/persons.test.ts`), Playwright e2e in `e2e/*.spec.ts`. Reuse mock helpers from `__tests__/utils.ts` (requests, users, JWTs). Coverage thresholds enforced in `jest.config.js`. Do not commit transient `e2e/test-results/`.
- **Pull requests:** Concise summary, linked issue, test evidence (`pnpm lint` + `pnpm test` + relevant Playwright run), and screenshots for visible UI changes. Never commit secrets.

## Important Files Not Yet Mentioned
- `.github/copilot-instructions.md` — Detailed contributor guide (supersedes some CLAUDE.md content)
- `AGENTS.md` — Repository guidelines for AI agents
- `docs/wiki/` — Additional documentation
- `docs/testing/` — Testing guides
- `Caddyfile` — Reverse proxy config for self-hosted. Strips `/storage` prefix to MinIO at `minio:9000`
- `vercel.json` — Vercel deployment config (crons: reminders at 7 AM UTC, purge-families at 2 AM UTC)
- `postcss.config.mjs` — Tailwind CSS 4 PostCSS plugin config (single plugin: `@tailwindcss/postcss`)
- `Dockerfile` — Multi-stage build (deps → builder → runner). Node 22. Runs the latest migrations, then Prisma `db push` on startup via `startup.sh`; refuses to drop columns unless `DB_PUSH_ACCEPT_DATA_LOSS=true` (see `docs/OPERATIONS.md`)
- `docker-compose.override.yml` — Local dev overrides (exposes postgres on port 5433, app on 3000)
- `docker-compose.coolify.yml` — the production stack as saved in Coolify
- `docs/DEPLOY_GO7S_SELFHOSTED.md` — Cấu hình cũ, máy này không còn trên `10.20.10.103` (go7s.net): NPM→3000, systemd, PostgreSQL Docker 5434, UFW, migration fixes, test credentials
- `.env.example` — Full env reference. For self-hosted: `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`. MinIO, Resend, Telegram, Zalo, AI keys
- `CHANGELOG.md` — Release history
- `docs/ROADMAP.md`, `docs/HANDOFF_CURRENT_STATE.md`, `docs/OPERATIONS.md` — phased plan, coding rules, operations runbook