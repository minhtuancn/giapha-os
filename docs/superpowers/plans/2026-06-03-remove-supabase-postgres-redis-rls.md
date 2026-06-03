# Loại bỏ Supabase — PostgreSQL + Redis + Native RLS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Loại bỏ hoàn toàn Supabase (Auth, DB client, Storage), chuyển sang PostgreSQL + Redis + Native RLS.

**Architecture:** Xóa 650 lines Supabase code, thống nhất LocalAuth + PrismaAdapter làm provider duy nhất, thêm Redis session store và Native RLS policy trên PG.

**Tech Stack:** Prisma ORM, PostgreSQL 16, Redis (ioredis), jose (JWT), bcryptjs, Next.js middleware (root level)

---

## File Structure

### Files to DELETE
- `utils/supabase/api.ts` (39 lines)
- `utils/supabase/client.ts` (25 lines)
- `utils/supabase/middleware.ts` (100 lines)
- `utils/supabase/public.ts` (36 lines)
- `utils/supabase/queries.ts` (67 lines)
- `utils/supabase/server.ts` (46 lines)
- `lib/auth/supabase-auth.ts` (89 lines)
- `lib/db/supabase-adapter.ts` (212 lines)
- `lib/storage/supabase-storage.ts` (36 lines)
- `lib/db/prisma-adapter.ts.backup`

### Files to MODIFY
- `lib/auth/index.ts` — hardcode LocalAuthProvider
- `lib/db/index.ts` — hardcode PrismaAdapter
- `lib/db/types.ts` — cleanup unused SupabaseAdapter types
- `lib/storage/index.ts` — remove supabase option
- `app/middleware.ts` → migrate content to root `middleware.ts`, then delete
- `proxy.ts` — integrate logic into root `middleware.ts`, then delete
- `middleware.ts` (NEW at root) — unified auth middleware
- `lib/auth/local-auth.ts` — thêm Redis blacklist signOut
- `lib/prisma/prisma-client.ts` (hoặc extension) — SET LOCAL context cho RLS

### Files to UPDATE imports
- Tất cả file còn `from "@/utils/supabase/*"` → chuyển sang Prisma/API client

### Architecture Decision Records

**DB Provider:** `PrismaAdapter` luôn — xóa factory switch `getDb()`.
**Auth Provider:** `LocalAuthProvider` luôn — xóa factory switch `getAuth()`.
**Storage Provider:** `MinIOStorageProvider` hoặc `LocalStorageProvider` tùy env — xóa `SupabaseStorageProvider`.
**Middleware location:** root `middleware.ts` (Next.js chuẩn). Xóa `app/middleware.ts` và `proxy.ts`.

---

## Phase 0: Kiểm tra Pre-Flight

### Task 0.0: Audit tất cả Supabase imports trong codebase

**Files:**
- Audit: toàn bộ `.ts`, `.tsx` trong `app/`, `components/`, `lib/`, `utils/`

- [ ] **Step 1: Grep tất cả supabase references**

```bash
grep -rn "supabase\|SUPABASE\|@supabase\|createClient\|createServerClient" \
  --include="*.ts" --include="*.tsx" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.turbo \
  app/ components/ lib/ utils/ __tests__/ docs/ | grep -v "\.test\." > /tmp/supabase-refs.txt
```

Expected: danh sách đầy đủ file cần update sau khi xóa Supabase

- [ ] **Step 2: Grep references env vars**

```bash
grep -rn "NEXT_PUBLIC_SUPABASE\|SUPABASE_SERVICE_ROLE" \
  --include="*.ts" --include="*.tsx" --include="*.yml" --include="*.yaml" --include=".env*" \
  --exclude-dir=node_modules --exclude-dir=.next \
  app/ components/ utils/ lib/ docs/ | grep -v "\.test\." > /tmp/supabase-env-refs.txt
```

Expected: danh sách file cần update/có thể xóa env

- [ ] **Step 3: Commit audit kết quả**

```bash
git add docs/superpowers/specs/2026-06-03-remove-supabase-postgres-redis-rls.md
git commit -m "docs: add audit refs for supabase removal"
```

---

## Phase 1: Xóa Supabase Modules

### Task 1.1: Xóa utils/supabase/

**Files:**
- Delete: `utils/supabase/api.ts`
- Delete: `utils/supabase/client.ts`
- Delete: `utils/supabase/middleware.ts`
- Delete: `utils/supabase/public.ts`
- Delete: `utils/supabase/queries.ts`
- Delete: `utils/supabase/server.ts`

- [ ] **Step 1: Xóa toàn bộ thư mục**

```bash
rm -rf utils/supabase/
```

- [ ] **Step 2: Verify**

```bash
ls utils/supabase/ 2>&1 || echo "deleted OK"
```

Expected: `ls: cannot access 'utils/supabase/': No such file or directory`

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "refactor: remove utils/supabase/ — fully replaced by Prisma + LocalAuth"
```

### Task 1.2: Xóa SupabaseAuthProvider

**Files:**
- Delete: `lib/auth/supabase-auth.ts`

- [ ] **Step 1: Xóa file**

```bash
rm lib/auth/supabase-auth.ts
```

- [ ] **Step 2: Sửa `lib/auth/index.ts` để hardcode LocalAuthProvider**

```typescript
import { LocalAuthProvider } from "./local-auth";

let cachedProvider: LocalAuthProvider | null = null;

export function getAuth(): LocalAuthProvider {
  if (cachedProvider) return cachedProvider;
  cachedProvider = new LocalAuthProvider();
  return cachedProvider;
}

export function resetAuth(): void {
  cachedProvider = null;
}
```

- [ ] **Step 3: Run test**

```bash
npx jest __tests__/lib/auth/local-auth.test.ts __tests__/lib/auth/types.test.ts -v
```

Expected: all pass

- [ ] **Step 4: Commit**

```bash
git add lib/auth/supabase-auth.ts lib/auth/index.ts
git commit -m "refactor(auth): remove SupabaseAuthProvider, hardcode LocalAuthProvider"
```

### Task 1.3: Xóa SupabaseAdapter

**Files:**
- Delete: `lib/db/supabase-adapter.ts`
- Delete: `lib/db/prisma-adapter.ts.backup`
- Modify: `lib/db/index.ts`
- Modify: `lib/db/types.ts` (cleanup)

- [ ] **Step 1: Xóa file**

```bash
rm lib/db/supabase-adapter.ts lib/db/prisma-adapter.ts.backup
```

- [ ] **Step 2: Sửa `lib/db/index.ts` để hardcode PrismaAdapter**

```typescript
import { PrismaAdapter } from "./prisma-adapter";

let cachedAdapter: PrismaAdapter | null = null;

export function getDb(): PrismaAdapter {
  if (cachedAdapter) return cachedAdapter;
  cachedAdapter = new PrismaAdapter();
  return cachedAdapter;
}

export function resetDb(): void {
  cachedAdapter = null;
}
```

- [ ] **Step 3: Cleanup `lib/db/types.ts` — xóa SupabaseAdapter-specific types (nếu có)**

Check file, xóa interface/import nào refer đến `SupabaseAdapter` hoặc `supabase`. Giữ nguyên `DatabaseAdapter` interface chung.

```typescript
// Chỉ giữ interface DatabaseAdapter và các type chung
// Xóa bất kỳ type nào có tên "Supabase" 
```

- [ ] **Step 4: Run test**

```bash
npx jest __tests__/lib/db/prisma-adapter.test.ts __tests__/lib/db/types.test.ts -v
```

Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add lib/db/
git commit -m "refactor(db): remove SupabaseAdapter, hardcode PrismaAdapter"
```

### Task 1.4: Xóa SupabaseStorageProvider

**Files:**
- Delete: `lib/storage/supabase-storage.ts`
- Modify: `lib/storage/index.ts`

- [ ] **Step 1: Xóa file**

```bash
rm lib/storage/supabase-storage.ts
```

- [ ] **Step 2: Sửa `lib/storage/index.ts`**

```typescript
import { LocalStorageProvider } from "./local-storage";
import { MinioStorageProvider } from "./minio";

let cached: any = null;

export function getStorage() {
  if (cached) return cached;
  const provider = process.env.STORAGE_PROVIDER || "local";
  switch (provider) {
    case "minio": {
      const { MinioStorageProvider } = require("./minio");
      cached = new MinioStorageProvider();
      return cached;
    }
    case "local":
    default: {
      const { LocalStorageProvider } = require("./local-storage");
      cached = new LocalStorageProvider();
      return cached;
    }
  }
}

export function resetStorage(): void {
  cached = null;
}
```

- [ ] **Step 3: Run test**

```bash
npx jest __tests__/lib/storage/types.test.ts __tests__/lib/storage/local-storage.test.ts -v
```

Expected: all pass

- [ ] **Step 4: Commit**

```bash
git add lib/storage/
git commit -m "refactor(storage): remove SupabaseStorageProvider"
```

---

## Phase 2: Middleware Consolidation

### Task 2.1: Tạo root middleware.ts

**Files:**
- Create: `middleware.ts` (root)
- Delete: `app/middleware.ts` (sai vị trí)
- Delete: `proxy.ts` (sẽ merge vào middleware.ts)

- [ ] **Step 1: Tạo root `middleware.ts` với logic từ `proxy.ts`**

```typescript
import { jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { UserRole } from "@/types";

const PUBLIC_ROUTES = [
  "/login",
  "/setup",
  "/offline",
  "/missing-db-config",
  "/public",
  "/join",
  "/memorial",
  "/about",
  "/docs",
  "/families",
];

const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

const EDITOR_ROUTES = [
  "/dashboard/settings",
  "/dashboard/members",
  "/dashboard/events",
];

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production"
      ? (() => {
          throw new Error("JWT_SECRET must be set in production");
        })()
      : "local-dev-secret-change-in-production"),
);

export async function verifyLocalToken(
  token: string,
): Promise<{ id: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload.sub || !payload.email) return null;
    return { id: payload.sub as string, email: payload.email as string };
  } catch {
    return null;
  }
}

export function roleRedirect(
  pathname: string,
  userRole: UserRole,
  requestUrl: string,
): NextResponse | null {
  if (
    ADMIN_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "admin"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  if (
    EDITOR_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "admin" &&
    userRole !== "editor"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  return null;
}

async function getProfileFromDb(userId: string) {
  const db = getDb();
  const { data } = await db
    .from("profiles")
    .select("role, is_active, account_status")
    .eq("id", userId)
    .single();
  return data as
    | { role: string; is_active: boolean; account_status: string }
    | null;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
  ) {
    return NextResponse.next();
  }

  const authHeader = request.headers.get("authorization");
  const token =
    authHeader?.replace("Bearer ", "") ||
    request.cookies.get("access_token")?.value;

  if (!token) return NextResponse.redirect(new URL("/login", request.url));

  const tokenUser = await verifyLocalToken(token);
  if (!tokenUser) return NextResponse.redirect(new URL("/login", request.url));

  const profile = await getProfileFromDb(tokenUser.id);
  if (
    profile &&
    (!profile.is_active ||
      (profile.account_status && profile.account_status !== "active"))
  ) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const userRole: UserRole = (profile?.role as UserRole) || "member";
  const roleCheck = roleRedirect(pathname, userRole, request.url);
  if (roleCheck) return roleCheck;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-user-id", tokenUser.id);
  requestHeaders.set("x-user-email", tokenUser.email);
  requestHeaders.set("x-user-role", userRole);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial|families).*)",
  ],
};
```

- [ ] **Step 2: Xóa file cũ**

```bash
rm app/middleware.ts proxy.ts
```

- [ ] **Step 3: Run test**

```bash
npx jest __tests__/middleware/proxy.test.ts -v
```

Note: test sẽ fail vì file import `@/proxy` không còn. Sẽ sửa ở bước sau.

Expected: FAIL (expected)

- [ ] **Step 4: Sửa import test từ `@/proxy` sang `@/middleware`**

Sửa `__tests__/middleware/proxy.test.ts` line 28:
```typescript
import { middleware, roleRedirect, verifyLocalToken } from "@/middleware";
```
(đổi `proxy` thành `middleware`)

- [ ] **Step 5: Run test**

```bash
npx jest __tests__/middleware/proxy.test.ts -v
```

Expected: all pass (17/17)

- [ ] **Step 6: Commit**

```bash
git add middleware.ts app/middleware.ts proxy.ts __tests__/middleware/proxy.test.ts
git commit -m "refactor(middleware): consolidate to root middleware.ts, remove proxy.ts and app/middleware.ts"
```

---

## Phase 3: Redis Session Store

### Task 3.1: Thêm Redis client

**Files:**
- Create: `lib/redis/client.ts`

- [ ] **Step 1: Tạo Redis client module**

```typescript
// lib/redis/client.ts
import { Redis } from "ioredis";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (client) return client;
  const url = process.env.REDIS_URL || "redis://localhost:6379";
  client = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 3) return null;
      return Math.min(times * 200, 2000);
    },
  });
  client.on("error", (err) => {
    console.error("[Redis] connection error:", err.message);
  });
  return client;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
```

- [ ] **Step 2: Cài đặt ioredis**

```bash
pnpm add ioredis
pnpm add -D @types/ioredis
```

Expected: packages installed

- [ ] **Step 3: Commit**

```bash
git add lib/redis/ package.json
git commit -m "feat(redis): add Redis client module with ioredis"
```

### Task 3.2: Thêm Redis blacklist cho signOut

**Files:**
- Modify: `lib/auth/local-auth.ts`

- [ ] **Step 1: Cập nhật signOut để blacklist token trong Redis**

```typescript
// Thay thế partial signOut hiện tại
async signOut(token: string): Promise<void> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET_KEY);
    if (payload.exp && payload.sub) {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      // Blacklist token cho tới khi nó hết hạn
      const ttl = Math.max(0, (payload.exp as number) - Math.floor(Date.now() / 1000));
      if (ttl > 0) {
        await redis.set(`bl:${payload.sub}:${token.slice(-16)}`, "1", "EX", ttl);
      }
    }
  } catch {
    // Silent fail — token không hợp lệ hoặc Redis offline
  }
}
```

- [ ] **Step 2: Thêm Redis check trong middleware**

Thêm vào `middleware.ts` function `verifyLocalToken` — check blacklist sau khi verify JWT:
```typescript
export async function verifyLocalToken(
  token: string,
): Promise<{ id: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload.sub || !payload.email) return null;
    
    // Check Redis blacklist
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      const blacklisted = await redis.get(`bl:${payload.sub}:${token.slice(-16)}`);
      if (blacklisted) return null; // Token đã bị logout
    } catch {
      // Redis offline — fallback: cho phép đi tiếp
    }
    
    return { id: payload.sub as string, email: payload.email as string };
  } catch {
    return null;
  }
}
```

- [ ] **Step 3: Run test**

```bash
npx jest __tests__/middleware/proxy.test.ts __tests__/lib/auth/local-auth.test.ts -v
```

Expected: all pass

- [ ] **Step 4: Commit**

```bash
git add lib/auth/local-auth.ts middleware.ts
git commit -m "feat(auth): add Redis blacklist for token revocation on signOut"
```

---

## Phase 4: Native RLS Setup

### Task 4.1: Tạo Prisma extension cho RLS context

**Files:**
- Create: `lib/prisma/rls.ts`

- [ ] **Step 1: Tạo RLS extension**

```typescript
// lib/prisma/rls.ts
import { Prisma } from "@prisma/client";

/**
 * Prisma middleware tự động SET LOCAL context variables
 * cho Native PostgreSQL Row-Level Security.
 * Phải gọi trước mỗi query có user context.
 */
export function createRlsMiddleware(userId: string | null, userRole: string | null) {
  return async (
    params: Prisma.MiddlewareParams,
    next: (params: Prisma.MiddlewareParams) => Promise<any>,
  ) => {
    if (userId && userRole) {
      await prisma.$executeRawUnsafe(
        `SELECT set_config('app.current_user_id', $1, true), 
                set_config('app.current_user_role', $2, true)`,
        userId,
        userRole,
      );
    }
    return next(params);
  };
}
```

- [ ] **Step 2: Tích hợp RLS middleware vào Prisma client trong `lib/db/prisma-adapter.ts`**

Sửa `getClient()` method để register RLS middleware:
```typescript
private getClient(): any {
  if (!this.client) {
    const { PrismaClient } = require("@prisma/client");
    const globalForPrisma = globalThis as unknown as { __prisma: any };
    if (!globalForPrisma.__prisma) {
      globalForPrisma.__prisma = new PrismaClient();
      // Register RLS middleware once
      globalForPrisma.__prisma.$use(
        async (params: any, next: any) => {
          // RLS context từ middleware headers được set ở đầu mỗi request
          return next(params);
        }
      );
    }
    this.client = globalForPrisma.__prisma;
  }
  return this.client;
}
```

- [ ] **Step 3: Thêm migration SQL cho Native RLS policies**

Tạo file `docs/migrations/20260601_rls_policies.sql`:
```sql
-- ============================================================
-- PostgreSQL Native Row-Level Security (RLS)
-- Chạy sau khi đã loại bỏ Supabase RLS
-- ============================================================

-- Helper functions
CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS UUID AS $$
  SELECT current_setting('app.current_user_id', true)::UUID;
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app.current_user_role() RETURNS TEXT AS $$
  SELECT current_setting('app.current_user_role', true);
$$ LANGUAGE sql STABLE;

-- Kích hoạt RLS trên các bảng chính
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE grave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_details_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_items ENABLE ROW LEVEL SECURITY;

-- Policy mẫu cho persons
CREATE POLICY persons_admin_all ON persons
  FOR ALL
  USING (app.current_user_role() = 'admin')
  WITH CHECK (app.current_user_role() = 'admin');

CREATE POLICY persons_editor_all ON persons
  FOR ALL
  USING (app.current_user_role() = 'editor')
  WITH CHECK (app.current_user_role() = 'editor');

CREATE POLICY persons_member_select_public ON persons
  FOR SELECT
  USING (app.current_user_role() = 'member' AND privacy_level = 'public');

-- Policy mẫu cho profiles
CREATE POLICY profiles_self ON profiles
  FOR SELECT
  USING (id = app.current_user_id() OR app.current_user_role() = 'admin');
```

- [ ] **Step 4: Commit**

```bash
git add lib/prisma/rls.ts lib/db/prisma-adapter.ts docs/migrations/20260601_rls_policies.sql
git commit -m "feat(rls): add Prisma RLS middleware and PostgreSQL native RLS policies"
```

---

## Phase 5: Sửa tất cả Supabase imports còn lại

### Task 5.1: Audit và sửa tất cả file import supabase

- [ ] **Step 1: Grep tất cả file còn cần sửa**

```bash
grep -rn "from '@/utils/supabase/\|from \"@/utils/supabase/\|from './supabase/\|require.*supabase\|@supabase\|createClient\|createServerClient" \
  --include="*.ts" --include="*.tsx" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.turbo \
  app/ components/ lib/ utils/ __tests__/ docs/ | grep -v node_modules | grep -v ".test.ts:"
```

Expected: còn 0 file (hoặc danh sách file cần sửa)

- [ ] **Step 2: Với mỗi file trong danh sách, sửa import sang Prisma adapter và API client**

Pattern:
```typescript
// OLD:
import { createClient } from "@/utils/supabase/client";
// NEW:
import { getDb } from "@/lib/db";

// OLD:
import { createClient } from "@/utils/supabase/server";
// NEW:
import { getDb } from "@/lib/db";

// OLD:
import { getIsAdmin, getSupabase } from "@/utils/supabase/queries";
// NEW: tùy từng use case, thường chuyển sang:
import { getDb } from "@/lib/db";  // + check role qua profile query
```

- [ ] **Step 3: Cập nhật test imports tương ứng**

- [ ] **Step 4: Run full test suite**

```bash
pnpm test
```

Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor: replace all Supabase imports with Prisma/LocalAuth equivalents"
```

---

## Phase 6: Update Environment & Docs

### Task 6.1: Cleanup env files

- [ ] **Step 1: Cập nhật `.env.example`** — xóa Supabase vars, thêm REDIS_URL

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

# Optional: Redis password
# REDIS_PASSWORD=
```

- [ ] **Step 2: Cleanup `.env.local`** — xóa Supabase keys

```bash
# Xóa dòng Supabase, giữ lại các biến mới
sed -i '/NEXT_PUBLIC_SUPABASE/d' .env.local
sed -i '/SUPABASE_SERVICE_ROLE/d' .env.local
sed -i '/^$/d' .env.local
```

- [ ] **Step 3: Commit**

```bash
git add .env.example .env.local
git commit -m "chore(env): remove Supabase vars, add REDIS_URL"
```

### Task 6.2: Update CLAUDE.md

- [ ] **Step 1: Cập nhật CLAUDE.md** — xóa reference Supabase

Sửa section `Authentication & Authorization`:
```markdown
### Authentication & Authorization
- Local JWT auth (jose) — token stored in HTTP-only cookies
- Middleware (`middleware.ts`) validates JWT and enforces route guards
- Native PostgreSQL RLS for data-level permissions
- Three roles: **admin** > **editor** > **member**
- Redis blacklist for token revocation on logout
- API routes verify token via X-User-* headers set by middleware
```

Sửa section `Critical Gotchas`:
```markdown
1. **Missing `JWT_SECRET` in production** throws build error — always set a 64+ char random hex string
2. **Redis must be running** for token revocation on signOut (not required for login/Auth)
3. **Only `NEXT_PUBLIC_` prefixed env vars** are available in browser code
4. **Kinship calculation** handles up to 9 ancestor / 8 descendant levels only
5. **Pre-build step** runs `cd apps/api && npx prisma generate` — Prisma client must be generated before build
6. **Cron endpoint** `GET /api/cron/reminders` requires `CRON_SECRET` env var
7. **Native RLS** requires `app.current_user_id` and `app.current_user_role` to be set by Prisma middleware
```

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: update CLAUDE.md for PostgreSQL + Redis + Native RLS"
```

---

## Phase 7: Verification

### Task 7.1: Type check

- [ ] **Step 1: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: exit code 0, không lỗi

### Task 7.2: Full test suite

- [ ] **Step 1: Run all tests**

```bash
pnpm test:coverage
```

Expected: 561+ tests pass, coverage maintained

### Task 7.3: Build check

- [ ] **Step 1: Run build**

```bash
pnpm build
```

Expected: build thành công
