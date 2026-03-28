# Dual Database Support + Comprehensive Testing — Design Spec

**Date:** 2026-03-28
**Status:** Approved
**Approach:** Feature-Slice Vertical (Phase-by-phase, each phase delivers working features on both backends)

## Goals

1. App runs on both Supabase cloud and self-hosted PostgreSQL (no Supabase dependency)
2. Comprehensive automated test suite covering all 30+ API endpoints and 20+ dashboard features
3. Manual testing checklist for UI/UX features that are hard to automate
4. CI pipeline runs tests on both database backends
5. Serves: self-hosted/on-premise deployment, better dev experience, vendor independence

## Current State

- **171 files** import Supabase client — no abstraction layer
- **87 RLS policies** use `auth.uid()` (Supabase-specific PostgreSQL extension)
- **Supabase Auth** used for login, middleware, JWT, sessions throughout
- **Supabase Storage** used in 3 files (avatars, person photos, grave photos)
- **apps/api** already uses Prisma — easy to redirect to local PostgreSQL
- **218 unit tests** pass, but no integration or e2e tests exist

## Architecture: Adapter Pattern

```
app code → Repository (interface) → Adapter (supabase | prisma)
                                         ↓              ↓
                                    Supabase cloud   PostgreSQL local
```

### Configuration

```env
DB_PROVIDER=supabase          # or "prisma"
AUTH_PROVIDER=supabase        # or "local"
STORAGE_PROVIDER=supabase     # or "local"
```

Default: all Supabase — zero breaking change for existing deployments.

### Directory Structure

```
lib/
  db/
    types.ts              # DatabaseAdapter + QueryBuilder interfaces
    index.ts              # Factory: select adapter by DB_PROVIDER
    supabase-adapter.ts   # Wraps existing Supabase client logic
    prisma-adapter.ts     # Translates to Prisma queries
    permission-guard.ts   # Application-layer RLS replacement for Prisma mode
  auth/
    types.ts              # AuthProvider interface
    index.ts              # Factory: select by AUTH_PROVIDER
    supabase-auth.ts      # Wraps existing Supabase Auth
    local-auth.ts         # bcrypt + jose JWT + sessions table
  storage/
    types.ts              # StorageProvider interface
    index.ts              # Factory: select by STORAGE_PROVIDER
    supabase-storage.ts   # Wraps Supabase Storage
    local-storage.ts      # Local filesystem (public/uploads/)
```

## Database Adapter Interface

```typescript
interface DatabaseAdapter {
  findMany(table: string, options?: QueryOptions): Promise<{ data: any[]; error?: string }>
  findOne(table: string, id: string): Promise<{ data: any | null; error?: string }>
  insert(table: string, data: Record<string, any>): Promise<{ data: any; error?: string }>
  update(table: string, id: string, data: Record<string, any>): Promise<{ data: any; error?: string }>
  delete(table: string, id: string): Promise<{ error?: string }>
  query(table: string): QueryBuilder
  rpc(fnName: string, params?: Record<string, any>): Promise<{ data: any; error?: string }>
}

interface QueryBuilder {
  select(columns: string): QueryBuilder
  eq(column: string, value: any): QueryBuilder
  neq(column: string, value: any): QueryBuilder
  ilike(column: string, pattern: string): QueryBuilder
  in(column: string, values: any[]): QueryBuilder
  order(column: string, options?: { ascending?: boolean }): QueryBuilder
  limit(count: number): QueryBuilder
  single(): Promise<{ data: any; error?: string }>
  execute(): Promise<{ data: any[]; error?: string }>
}

interface Filter {
  column: string
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'ilike' | 'in' | 'is'
  value: any
}

interface QueryOptions {
  select?: string
  filters?: Filter[]
  order?: { column: string; ascending?: boolean }
  limit?: number
  offset?: number
}
```

**SupabaseAdapter:** Delegates to existing Supabase client — zero behavior change.
**PrismaAdapter:** Translates QueryBuilder calls to Prisma queries.

### RLS Replacement for Prisma Mode

`lib/db/permission-guard.ts` — checks user role before each query:
- `member`: SELECT only
- `editor`: SELECT + INSERT + UPDATE
- `admin`: all operations

Logic mirrors existing RLS policies but at application layer.

## Auth Provider Interface

```typescript
interface AuthProvider {
  signIn(email: string, password: string): Promise<AuthResult>
  signUp(email: string, password: string): Promise<AuthResult>
  signOut(token: string): Promise<void>
  getUser(token: string): Promise<{ user: AuthUser | null; error?: string }>
  refreshToken(refreshToken: string): Promise<AuthResult>
  resetPassword(email: string): Promise<{ error?: string }>
  updatePassword(token: string, newPassword: string): Promise<{ error?: string }>
  createUser(email: string, password: string): Promise<AuthResult>
  deleteUser(userId: string): Promise<{ error?: string }>
}
```

**Local Auth implementation:**
- Passwords: `bcrypt` hash, cost factor 12
- JWT: `jose` library, access token 15min, refresh token 30 days
- New Prisma models: `auth_users` (id, email, password_hash, created_at), `auth_sessions` (id, user_id, refresh_token_hash, expires_at)
- First user auto-becomes admin (same logic as current)

## Storage Provider Interface

```typescript
interface StorageProvider {
  upload(bucket: string, path: string, file: File | Buffer): Promise<{ url: string; error?: string }>
  delete(bucket: string, paths: string[]): Promise<{ error?: string }>
  getPublicUrl(bucket: string, path: string): string
}
```

**Local Storage:** Files saved to `public/uploads/{bucket}/{path}`, served by Next.js static.
**Scope:** Only 3 files use Storage (MemberForm, MemberPhotoGallery, grave/actions).

## Migration Plan — 6 Phases

### Phase 1: Core Infrastructure
- Create interfaces + factory pattern in `lib/db/`, `lib/auth/`, `lib/storage/`
- Implement `SupabaseAdapter` wrapping existing logic (zero behavior change)
- Move Prisma schema from `apps/api/prisma/` to root `prisma/` (shared)
- Add `auth_users` and `auth_sessions` models to Prisma schema
- **Test:** Unit tests for adapter factory, correct implementation selection

### Phase 2: Persons + Relationships (Core Feature)
- Migrate ~15 files using `supabase.from("persons")` to `db.query("persons")`
- Implement `PrismaAdapter` for persons and relationships tables
- Implement `permission-guard.ts` for Prisma mode
- **Test:** Integration tests — CRUD persons/relationships on both backends

### Phase 3: Auth Dual-Mode
- Implement `local-auth.ts` (bcrypt + JWT)
- Update middleware to use `AuthProvider` interface
- Update login/register/password-reset flows
- **Test:** Login/register/JWT/refresh/role-check on both auth providers

### Phase 4: Remaining Features
- Migrate events, graves, branches, bots, notifications, audit_log, settings (~40 files)
- Implement PrismaAdapter methods for all remaining tables
- Port 5 RPC functions to application-layer equivalents for Prisma mode
- **Test:** Integration tests for each feature group on both backends

### Phase 5: Storage + Public Pages + Admin
- Implement `local-storage.ts` (filesystem)
- Refactor 3 Storage files to use `StorageProvider`
- Update public/memorial pages to use adapter
- **Test:** Upload/delete/serve files on both backends

### Phase 6: E2E Tests + Manual Checklist
- Playwright e2e tests for 8 critical flows
- Manual testing checklist document
- CI pipeline: lint → unit → docker compose → integration (2 backends) → e2e → cleanup

## 8 Critical E2E Flows (Playwright)

1. Register → first user becomes admin → login → dashboard
2. CRUD person → verify in tree view
3. Create relationship → verify kinship calculation
4. Export/Import JSON backup
5. Public share token → view tree without login
6. Invitation link → new user joins as member
7. Telegram bot commands (/giapha, /lichgio)
8. Cron reminder → email/bot notification sent correctly

## Manual Test Checklist

- D3 tree render: layout, zoom/pan, vertical/horizontal modes
- Leaflet map: markers at correct GPS, cemetery grouping
- Memorial page: Open Graph preview for social sharing
- Mobile responsive: 3 breakpoints (320px, 768px, 1024px)
- i18n: switch vi/en/zh displays correctly throughout
- File upload: avatar/photos display correctly after upload
- Dark mode / theme switching
- Kinship calculation: test 9 ancestor + 8 descendant levels

## Docker Compose for Local PostgreSQL

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_DB: giapha_os
      POSTGRES_USER: giapha
      POSTGRES_PASSWORD: dev_password
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

## CI Pipeline

```
pnpm lint
  → pnpm test (unit, 218+ tests)
  → docker compose up -d
  → DB_PROVIDER=prisma pnpm test:integration
  → DB_PROVIDER=supabase pnpm test:integration
  → npx playwright test
  → docker compose down
```

## Risks and Mitigations

| Risk | Mitigation |
|------|-----------|
| QueryBuilder interface can't cover all Supabase-specific queries | Escape hatch: `adapter.raw(sql)` for edge cases |
| RLS at app layer may have subtle differences from DB-level RLS | Port each RLS policy as a unit test, run against both backends |
| Prisma schema drift from Supabase schema | Single source of truth: Prisma schema generates both DB migrations and TypeScript types |
| Auth migration breaks existing sessions | SupabaseAuth remains default; LocalAuth is opt-in only |
| Large refactor (56+ files) introduces bugs | Phase-by-phase with tests after each phase; SupabaseAdapter as zero-change baseline |
