# PostgreSQL + Auth.js Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate từ Supabase cloud sang self-hosted PostgreSQL + local auth (JWT) + MinIO storage bằng cách kích hoạt provider pattern đã có sẵn và thêm MinIO provider còn thiếu.

**Architecture:** Project đã có provider pattern hoàn chỉnh (`AUTH_PROVIDER`, `DB_PROVIDER`, `STORAGE_PROVIDER`). `LocalAuthProvider` và `PrismaAdapter` đã tồn tại và hoạt động. Migration chủ yếu là: (1) thêm MinIO storage provider, (2) sửa middleware không dùng Supabase trực tiếp, (3) thêm tables còn thiếu vào Prisma schema, (4) kích hoạt providers qua env vars, (5) update Docker Compose.

**Tech Stack:** PostgreSQL 16, Prisma ORM, bcryptjs + jose (JWT), MinIO (@aws-sdk/client-s3), Caddy, Docker Compose

---

## File Structure

**New files:**
- `lib/storage/minio.ts` — MinIO S3-compatible storage provider
- `scripts/migrate-data.sh` — Dump Supabase DB → restore local PostgreSQL
- `scripts/migrate-storage.sh` — Copy Supabase Storage files → MinIO

**Modified files:**
- `docker-compose.yml` — Remove `localdb` profile, add MinIO service
- `Caddyfile` — Add `/storage/*` → MinIO proxy
- `lib/storage/index.ts` — Add `minio` case
- `lib/db/prisma-adapter.ts` — Add missing tables to TABLE_TO_MODEL
- `apps/api/prisma/schema.prisma` — Add Family, FamilyMember, SystemSettings models
- `docs/schema.sql` — Add auth_users, auth_sessions, families, family_members, system_settings tables
- `app/middleware.ts` — Remove Supabase SSR, verify JWT directly via jose
- `app/login/page.tsx` + `apps/web/app/login/page.tsx` — Replace supabase.auth.* with fetch to API routes
- `utils/familyAuth.ts` — Replace Supabase imports with `getDb()` provider
- `app/admin/system-settings/actions.ts` + `apps/web/app/admin/system-settings/actions.ts` — Replace `createServiceRoleClient()` with `getDb()`
- `next.config.ts` — Update CSP headers (remove Supabase, add MinIO)
- `docker-compose.yml` — Add env vars for new providers

---

## Task 1: Docker Compose — PostgreSQL Default + MinIO

**Files:**
- Modify: `docker-compose.yml`
- Modify: `Caddyfile`

- [ ] **Step 1: Đọc docker-compose.yml hiện tại và xác định vị trí thay đổi**

```bash
cat docker-compose.yml
```

- [ ] **Step 2: Sửa docker-compose.yml — bỏ `profiles: ["localdb"]`, thêm MinIO**

Thay toàn bộ nội dung `docker-compose.yml`:

```yaml
# =============================================================================
# Gia Pha OS — Docker Compose (self-hosted production)
# =============================================================================
# Quick start:
#   cp .env.example .env
#   # Edit .env with your values
#   docker compose up -d
# =============================================================================

services:
  # ---------------------------------------------------------------------------
  # Caddy — Reverse proxy + automatic HTTPS (Let's Encrypt)
  # ---------------------------------------------------------------------------
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    depends_on:
      - app
    networks:
      - giapha

  # ---------------------------------------------------------------------------
  # Next.js Application
  # ---------------------------------------------------------------------------
  app:
    build:
      context: .
      dockerfile: Dockerfile
      args:
        NEXT_PUBLIC_SITE_URL: ${NEXT_PUBLIC_SITE_URL:-https://giapha.go7s.net}
        NEXT_PUBLIC_APP_VERSION: ${NEXT_PUBLIC_APP_VERSION:-}
    restart: unless-stopped
    expose:
      - "3000"
    environment:
      NODE_ENV: production
      # --- Database (local PostgreSQL) ---
      DATABASE_URL: postgresql://${POSTGRES_USER:-giapha}:${POSTGRES_PASSWORD:-changeme}@postgres:5432/${POSTGRES_DB:-giapha_os}
      DIRECT_URL: postgresql://${POSTGRES_USER:-giapha}:${POSTGRES_PASSWORD:-changeme}@postgres:5432/${POSTGRES_DB:-giapha_os}
      DB_PROVIDER: prisma
      # --- Auth (local JWT) ---
      AUTH_PROVIDER: local
      JWT_SECRET: ${JWT_SECRET}
      # --- Storage (MinIO) ---
      STORAGE_PROVIDER: minio
      MINIO_ENDPOINT: minio
      MINIO_PORT: "9000"
      MINIO_USE_SSL: "false"
      MINIO_ACCESS_KEY: ${MINIO_ACCESS_KEY:-giapha_minio}
      MINIO_SECRET_KEY: ${MINIO_SECRET_KEY}
      MINIO_PUBLIC_URL: ${NEXT_PUBLIC_SITE_URL:-https://giapha.go7s.net}/storage
      # --- Application ---
      SITE_NAME: ${SITE_NAME:-Gia Phả OS}
      NEXT_PUBLIC_SITE_URL: ${NEXT_PUBLIC_SITE_URL:-https://giapha.go7s.net}
      # --- Security ---
      CRON_SECRET: ${CRON_SECRET}
      API_CORS_ALLOWED_ORIGINS: ${API_CORS_ALLOWED_ORIGINS:-https://giapha.go7s.net}
      # --- Bots (optional) ---
      TELEGRAM_BOT_TOKEN: ${TELEGRAM_BOT_TOKEN:-}
      ZALO_OA_SECRET: ${ZALO_OA_SECRET:-}
      ZALO_APP_ID: ${ZALO_APP_ID:-}
      # --- AI (optional) ---
      OPENAI_API_KEY: ${OPENAI_API_KEY:-}
      # --- Email (optional) ---
      RESEND_API_KEY: ${RESEND_API_KEY:-}
    depends_on:
      postgres:
        condition: service_healthy
      minio:
        condition: service_healthy
    networks:
      - giapha

  # ---------------------------------------------------------------------------
  # Cron — calls self-hosted cron API endpoints daily
  # ---------------------------------------------------------------------------
  cron:
    image: alpine:3.20
    restart: unless-stopped
    environment:
      CRON_SECRET: ${CRON_SECRET}
      SITE_URL: ${NEXT_PUBLIC_SITE_URL:-https://giapha.go7s.net}
    volumes:
      - ./scripts/cron-jobs.sh:/cron-jobs.sh:ro
    entrypoint: >
      sh -c "
        echo '0 7 * * * sh /cron-jobs.sh reminders' > /etc/crontabs/root &&
        echo '0 2 * * * sh /cron-jobs.sh purge-families' >> /etc/crontabs/root &&
        crond -f -l 6
      "
    depends_on:
      - app
    networks:
      - giapha

  # ---------------------------------------------------------------------------
  # PostgreSQL — primary database
  # ---------------------------------------------------------------------------
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-giapha_os}
      POSTGRES_USER: ${POSTGRES_USER:-giapha}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-changeme}
    ports:
      - "127.0.0.1:5433:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./docs/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-giapha} -d ${POSTGRES_DB:-giapha_os}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - giapha

  # ---------------------------------------------------------------------------
  # MinIO — S3-compatible object storage
  # ---------------------------------------------------------------------------
  minio:
    image: minio/minio:latest
    restart: unless-stopped
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_ACCESS_KEY:-giapha_minio}
      MINIO_ROOT_PASSWORD: ${MINIO_SECRET_KEY}
    ports:
      - "127.0.0.1:9001:9001"
    volumes:
      - minio_data:/data
    healthcheck:
      test: ["CMD", "mc", "ready", "local"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - giapha

  # ---------------------------------------------------------------------------
  # MinIO Init — creates default buckets on first run
  # ---------------------------------------------------------------------------
  minio-init:
    image: minio/mc:latest
    depends_on:
      minio:
        condition: service_healthy
    entrypoint: >
      sh -c "
        mc alias set local http://minio:9000 ${MINIO_ACCESS_KEY:-giapha_minio} ${MINIO_SECRET_KEY} &&
        mc mb --ignore-existing local/avatars &&
        mc mb --ignore-existing local/photos &&
        mc mb --ignore-existing local/documents &&
        mc anonymous set download local/avatars &&
        mc anonymous set download local/photos
      "
    networks:
      - giapha

volumes:
  caddy_data:
  caddy_config:
  pgdata:
  minio_data:

networks:
  giapha:
    driver: bridge
```

- [ ] **Step 3: Sửa Caddyfile — thêm proxy /storage/* → MinIO**

```caddy
# =============================================================================
# Gia Pha OS — Caddyfile
# =============================================================================

giapha.go7s.net {
    # Proxy storage requests to MinIO (must be before main reverse_proxy)
    handle /storage/* {
        uri strip_prefix /storage
        reverse_proxy minio:9000
    }

    # Reverse proxy to Next.js
    reverse_proxy app:3000

    encode gzip zstd

    log {
        output file /data/logs/access.log {
            roll_size 10mb
            roll_keep 5
        }
    }
}
```

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml Caddyfile
git commit -m "feat(infra): add PostgreSQL + MinIO to docker-compose, proxy storage via Caddy"
```

---

## Task 2: Prisma Schema — Thêm Bảng Còn Thiếu

**Files:**
- Modify: `apps/api/prisma/schema.prisma`
- Modify: `lib/db/prisma-adapter.ts`

Các bảng `families`, `family_members`, `system_settings` được dùng bởi Plans 1-3 nhưng chưa có trong Prisma schema.

- [ ] **Step 1: Thêm models vào cuối `apps/api/prisma/schema.prisma`**

Thêm sau dòng cuối cùng (sau `SyncLog` model):

```prisma
// ============================================================================
// Family Management (Plans 1-3)
// ============================================================================

model Family {
  id          String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  name        String
  slug        String   @unique
  description String?
  created_by  String   @db.Uuid
  is_public   Boolean  @default(false)
  is_template Boolean  @default(false)
  status      String   @default("active") // active, archived, deleted
  cloned_from String?  @db.Uuid
  deleted_at  DateTime? @db.Timestamptz
  created_at  DateTime @default(now()) @db.Timestamptz
  updated_at  DateTime @default(now()) @db.Timestamptz

  members     FamilyMember[]

  @@index([slug])
  @@index([status])
  @@index([is_template, status])
  @@map("families")
}

model FamilyMember {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  family_id String   @db.Uuid
  user_id   String   @db.Uuid
  role      String   @default("member") // owner, admin, editor, member
  created_at DateTime @default(now()) @db.Timestamptz

  family    Family   @relation(fields: [family_id], references: [id], onDelete: Cascade)

  @@unique([family_id, user_id])
  @@index([user_id])
  @@map("family_members")
}

// ============================================================================
// System Settings (key-value store for admin configuration)
// ============================================================================

model SystemSettings {
  key        String   @id
  value      Json
  updated_at DateTime @default(now()) @db.Timestamptz

  @@map("system_settings")
}
```

- [ ] **Step 2: Thêm vào TABLE_TO_MODEL trong `lib/db/prisma-adapter.ts`**

Tìm dòng `subscriptions: "subscription",` (khoảng dòng 42) và thêm sau đó:

```typescript
  families: "family",
  family_members: "familyMember",
  system_settings: "systemSettings",
```

- [ ] **Step 3: Verify Prisma client generate thành công**

```bash
cd apps/api && npx prisma generate
```

Expected: `✔ Generated Prisma Client`

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma lib/db/prisma-adapter.ts
git commit -m "feat(prisma): add Family, FamilyMember, SystemSettings models and TABLE_TO_MODEL entries"
```

---

## Task 3: Schema SQL — Thêm Tables Còn Thiếu

**Files:**
- Modify: `docs/schema.sql`

Schema SQL được dùng làm init script cho PostgreSQL Docker container. Cần bổ sung `auth_users`, `auth_sessions`, `families`, `family_members`, `system_settings`.

- [ ] **Step 1: Kiểm tra cuối file docs/schema.sql**

```bash
tail -50 docs/schema.sql
```

- [ ] **Step 2: Thêm các tables vào cuối docs/schema.sql**

```sql
-- ============================================================================
-- Local Auth Tables (used when AUTH_PROVIDER=local)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.auth_users (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
  refresh_token_hash  TEXT        NOT NULL,
  expires_at          TIMESTAMPTZ NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON public.auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON public.auth_sessions(expires_at);

-- ============================================================================
-- Family Management Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.families (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL,
  slug        TEXT        NOT NULL UNIQUE,
  description TEXT,
  created_by  UUID        NOT NULL,
  is_public   BOOLEAN     NOT NULL DEFAULT FALSE,
  is_template BOOLEAN     NOT NULL DEFAULT FALSE,
  status      TEXT        NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'archived', 'deleted')),
  cloned_from UUID,
  deleted_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_families_slug ON public.families(slug);
CREATE INDEX IF NOT EXISTS idx_families_status ON public.families(status);
CREATE INDEX IF NOT EXISTS idx_families_template ON public.families(is_template, status)
  WHERE is_template = TRUE;

CREATE TABLE IF NOT EXISTS public.family_members (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id  UUID        NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL,
  role       TEXT        NOT NULL DEFAULT 'member'
                         CHECK (role IN ('owner', 'admin', 'editor', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (family_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_family_members_user_id ON public.family_members(user_id);

-- ============================================================================
-- System Settings (key-value admin config)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.system_settings (
  key        TEXT        PRIMARY KEY,
  value      JSONB       NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Default plan limits
INSERT INTO public.system_settings (key, value) VALUES
  ('free_plan_max_families',       '{"count": 2}'),
  ('pro_plan_max_families',        '{"count": 5}'),
  ('enterprise_plan_max_families', '{"count": null}')
ON CONFLICT (key) DO NOTHING;
```

- [ ] **Step 3: Commit**

```bash
git add docs/schema.sql
git commit -m "feat(schema): add auth_users, auth_sessions, families, family_members, system_settings tables"
```

---

## Task 4: MinIO Storage Provider

**Files:**
- Create: `lib/storage/minio.ts`
- Modify: `lib/storage/index.ts`

- [ ] **Step 1: Viết test trước**

Tạo file `__tests__/lib/storage/minio.test.ts`:

```typescript
// Test MinioStorageProvider.getPublicUrl() — pure function, no network
import { MinioStorageProvider } from '@/lib/storage/minio'

describe('MinioStorageProvider', () => {
  const OLD_ENV = process.env

  beforeEach(() => {
    process.env = {
      ...OLD_ENV,
      MINIO_PUBLIC_URL: 'https://example.com/storage',
    }
  })

  afterEach(() => {
    process.env = OLD_ENV
  })

  it('getPublicUrl returns correct URL', () => {
    const provider = new MinioStorageProvider()
    expect(provider.getPublicUrl('avatars', 'user/abc.jpg'))
      .toBe('https://example.com/storage/avatars/user/abc.jpg')
  })

  it('getPublicUrl trims trailing slash from public URL', () => {
    process.env.MINIO_PUBLIC_URL = 'https://example.com/storage/'
    const provider = new MinioStorageProvider()
    expect(provider.getPublicUrl('photos', 'test.png'))
      .toBe('https://example.com/storage/photos/test.png')
  })
})
```

- [ ] **Step 2: Chạy test để xác nhận fail**

```bash
pnpm test -- --testPathPattern="minio.test"
```

Expected: FAIL với `Cannot find module '@/lib/storage/minio'`

- [ ] **Step 3: Tạo `lib/storage/minio.ts`**

```typescript
import type { StorageProvider } from './types'
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
  ObjectIdentifier,
} from '@aws-sdk/client-s3'

function getClient(): S3Client {
  return new S3Client({
    endpoint: `http${process.env.MINIO_USE_SSL === 'true' ? 's' : ''}://${process.env.MINIO_ENDPOINT || 'localhost'}:${process.env.MINIO_PORT || '9000'}`,
    region: 'us-east-1', // MinIO ignores this but S3 client requires it
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY || '',
      secretAccessKey: process.env.MINIO_SECRET_KEY || '',
    },
    forcePathStyle: true, // Required for MinIO
  })
}

export class MinioStorageProvider implements StorageProvider {
  async upload(
    bucket: string,
    filePath: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    try {
      const client = getClient()
      const buffer = Buffer.isBuffer(file)
        ? file
        : Buffer.from(await (file as File).arrayBuffer())
      const contentType = Buffer.isBuffer(file) ? 'application/octet-stream' : (file as File).type

      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: filePath,
        Body: buffer,
        ContentType: contentType,
      }))

      return { url: this.getPublicUrl(bucket, filePath) }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Upload failed' }
    }
  }

  async delete(bucket: string, paths: string[]): Promise<{ error?: string }> {
    try {
      const client = getClient()
      const objects: ObjectIdentifier[] = paths.map((Key) => ({ Key }))
      await client.send(new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: objects, Quiet: true },
      }))
      return {}
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Delete failed' }
    }
  }

  getPublicUrl(bucket: string, filePath: string): string {
    const base = (process.env.MINIO_PUBLIC_URL || '').replace(/\/$/, '')
    return `${base}/${bucket}/${filePath}`
  }
}
```

- [ ] **Step 4: Chạy test — xác nhận pass**

```bash
pnpm test -- --testPathPattern="minio.test"
```

Expected: PASS (2 tests)

- [ ] **Step 5: Thêm `minio` case vào `lib/storage/index.ts`**

Tìm dòng `case 'local':` và thêm case mới trước `default:`:

```typescript
    case 'minio': {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { MinioStorageProvider } = require('./minio')
      cachedProvider = new MinioStorageProvider()
      return cachedProvider!
    }
```

- [ ] **Step 6: Thêm `@aws-sdk/client-s3` vào dependencies**

```bash
pnpm add @aws-sdk/client-s3
```

- [ ] **Step 7: Commit**

```bash
git add lib/storage/minio.ts lib/storage/index.ts __tests__/lib/storage/minio.test.ts package.json pnpm-lock.yaml
git commit -m "feat(storage): add MinIO S3-compatible storage provider"
```

---

## Task 5: familyAuth.ts — Bỏ Supabase, Dùng getDb()

**Files:**
- Modify: `utils/familyAuth.ts`

File này dùng `createClient` và `createServiceRoleClient` từ Supabase trực tiếp. Cần thay bằng `getDb()`.

- [ ] **Step 1: Đọc file hiện tại**

```bash
cat utils/familyAuth.ts
```

- [ ] **Step 2: Thay toàn bộ nội dung `utils/familyAuth.ts`**

```typescript
import { cache } from 'react'
import { getDb } from '@/lib/db'
import { cookies } from 'next/headers'
import { Family, FamilyMember, FamilyMemberRole, FamilyWithRole } from '@/types'

// ── Role weights ──────────────────────────────────────────────────────────────

const ROLE_WEIGHTS: Record<FamilyMemberRole, number> = {
  owner:  4,
  admin:  3,
  editor: 2,
  member: 1,
}

// ── Pure helpers ──────────────────────────────────────────────────────────────

export function hasMinRole(
  userRole: FamilyMemberRole,
  minRole: FamilyMemberRole
): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[minRole]
}

export function checkFamilyLimit(
  currentCount: number,
  maxFamilies: number | null
): boolean {
  if (maxFamilies === null) return true
  return currentCount < maxFamilies
}

export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ── DB queries ────────────────────────────────────────────────────────────────

export const getFamilyBySlug = cache(async (slug: string): Promise<Family | null> => {
  const db = getDb()
  const { data, error } = await db
    .from('families')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyBySlug error:', error)
  return data as Family | null
})

export const getFamilyBySlugForManagement = cache(async function getFamilyBySlugForManagement(
  slug: string
): Promise<Family | null> {
  const db = getDb()
  const { data, error } = await db
    .from('families')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) console.error('[getFamilyBySlugForManagement]', error)
  return data as Family | null
})

export const getFamilyMembership = cache(async function getFamilyMembership(
  userId: string,
  familyId: string
): Promise<FamilyMember | null> {
  const db = getDb()
  const { data, error } = await db
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .eq('family_id', familyId)
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyMembership error:', error)
  return data as FamilyMember | null
})

export async function getUserFamilies(userId: string): Promise<FamilyWithRole[]> {
  const db = getDb()
  const { data, error } = await db
    .from('family_members')
    .select('role, family_id')
    .eq('user_id', userId)
    .execute()
  if (error) console.error('getUserFamilies error:', error)
  if (!data?.length) return []

  // Fetch families for each membership
  const familyIds = data.map((d: { family_id: string }) => d.family_id)
  const { data: families } = await db
    .from('families')
    .select('*')
    .in('id', familyIds)
    .eq('status', 'active')
    .execute()

  if (!families?.length) return []
  return families.map((family: Family) => {
    const membership = data.find((d: { family_id: string; role: string }) => d.family_id === family.id)
    return { ...family, my_role: (membership?.role ?? 'member') as FamilyMemberRole }
  })
}

export async function getFamilyLimit(plan: string): Promise<number | null> {
  const db = getDb()
  const key = `${plan}_plan_max_families`
  const { data, error } = await db
    .from('system_settings')
    .select('value')
    .eq('key', key)
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyLimit error:', error)
  if (!data) return 2
  return (data.value as { count: number | null }).count
}
```

- [ ] **Step 3: Chạy tests để đảm bảo không break**

```bash
pnpm test -- --testPathPattern="familyAuth"
```

Expected: PASS (hoặc không có test file — OK)

- [ ] **Step 4: Commit**

```bash
git add utils/familyAuth.ts
git commit -m "refactor(familyAuth): replace Supabase clients with getDb() provider"
```

---

## Task 6: Admin System Settings Actions — Bỏ Supabase

**Files:**
- Modify: `app/admin/system-settings/actions.ts`
- Modify: `apps/web/app/admin/system-settings/actions.ts`

- [ ] **Step 1: Thay `app/admin/system-settings/actions.ts`**

```typescript
'use server'

import { getIsAdmin } from '@/utils/supabase/queries'
import { getDb } from '@/lib/db'
import { revalidatePath } from 'next/cache'

export async function updatePlanLimit(
  plan: 'free' | 'pro' | 'enterprise',
  count: number | null
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = getDb()
  const key = `${plan}_plan_max_families`
  const { error } = await db
    .from('system_settings')
    .upsert({ key, value: { count }, updated_at: new Date().toISOString() })
    .execute()

  if (error) return { error }
  revalidatePath('/admin/system-settings')
  return {}
}

export async function setFamilyTemplate(
  familyId: string,
  isTemplate: boolean
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = getDb()
  const { error } = await db
    .from('families')
    .update({ is_template: isTemplate })
    .eq('id', familyId)
    .execute()

  if (error) return { error }
  revalidatePath('/admin/system-settings')
  revalidatePath('/families/community')
  return {}
}
```

- [ ] **Step 2: Áp dụng cùng thay đổi cho `apps/web/app/admin/system-settings/actions.ts`**

Nội dung giống hệt Step 1.

- [ ] **Step 3: Commit**

```bash
git add app/admin/system-settings/actions.ts apps/web/app/admin/system-settings/actions.ts
git commit -m "refactor(admin): replace createServiceRoleClient() with getDb() in system-settings actions"
```

---

## Task 7: Middleware Rewrite — Bỏ Supabase SSR

**Files:**
- Modify: `app/middleware.ts`

Middleware hiện tại dùng `createServerClient` từ `@supabase/ssr` và `supabase.auth.getUser()` cho mỗi request. Cần thay bằng JWT verification trực tiếp (dùng `jose`) khi `AUTH_PROVIDER=local`.

- [ ] **Step 1: Viết test cho helper function**

Tạo `__tests__/middleware/verifyToken.test.ts`:

```typescript
import { SignJWT } from 'jose'

const JWT_SECRET = new TextEncoder().encode('test-secret-32-chars-minimum-len')

async function makeToken(payload: object, expiresIn = '15m') {
  return new SignJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(JWT_SECRET)
}

describe('JWT verification helper logic', () => {
  it('valid token returns user id and email', async () => {
    const token = await makeToken({ sub: 'user-123', email: 'test@example.com' })
    const { jwtVerify } = await import('jose')
    const { payload } = await jwtVerify(token, JWT_SECRET)
    expect(payload.sub).toBe('user-123')
    expect(payload.email).toBe('test@example.com')
  })

  it('expired token throws', async () => {
    const token = await makeToken({ sub: 'user-123', email: 'test@example.com' }, '0s')
    const { jwtVerify } = await import('jose')
    await new Promise((r) => setTimeout(r, 10)) // let it expire
    await expect(jwtVerify(token, JWT_SECRET)).rejects.toThrow()
  })
})
```

- [ ] **Step 2: Chạy test để xác nhận pass (jose đã có sẵn)**

```bash
pnpm test -- --testPathPattern="verifyToken.test"
```

Expected: PASS

- [ ] **Step 3: Thay toàn bộ `app/middleware.ts`**

```typescript
import { jwtVerify } from 'jose'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseServerClient } from '@/utils/supabase/server'
import { cookies } from 'next/headers'
import { getDb } from '@/lib/db'

const PUBLIC_ROUTES = [
  '/login',
  '/setup',
  '/offline',
  '/missing-db-config',
  '/public',
  '/join',
  '/memorial',
]

const ADMIN_ROUTES = ['/dashboard/users', '/dashboard/settings/bots']

const EDITOR_ROUTES = [
  '/dashboard/settings',
  '/dashboard/members',
  '/dashboard/events',
]

type UserRole = 'admin' | 'editor' | 'member'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'local-dev-secret-change-in-production'
)

async function verifyLocalToken(token: string): Promise<{ id: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET)
    if (!payload.sub || !payload.email) return null
    return { id: payload.sub as string, email: payload.email as string }
  } catch {
    return null
  }
}

async function getProfileFromDb(userId: string) {
  const db = getDb()
  const { data } = await db
    .from('profiles')
    .select('role, is_active, account_status')
    .eq('id', userId)
    .single()
  return data
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next()
  }

  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
  ) {
    return NextResponse.next()
  }

  const authProvider = process.env.AUTH_PROVIDER || 'supabase'

  // ── Local auth (JWT) ──────────────────────────────────────────────────────
  if (authProvider === 'local') {
    const authHeader = request.headers.get('authorization')
    const token =
      authHeader?.replace('Bearer ', '') ||
      request.cookies.get('access_token')?.value

    if (!token) return NextResponse.redirect(new URL('/login', request.url))

    const userFromToken = await verifyLocalToken(token)
    if (!userFromToken) return NextResponse.redirect(new URL('/login', request.url))

    const profile = await getProfileFromDb(userFromToken.id)
    if (profile && (!profile.is_active || (profile.account_status && profile.account_status !== 'active'))) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    const userRole: UserRole = (profile?.role as UserRole) || 'member'

    if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
      if (userRole !== 'admin') return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    if (EDITOR_ROUTES.some((route) => pathname.startsWith(route))) {
      if (userRole !== 'admin' && userRole !== 'editor') {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      }
    }

    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', userFromToken.id)
    requestHeaders.set('x-user-email', userFromToken.email)
    requestHeaders.set('x-user-role', userRole)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  // ── Supabase auth (fallback for migration period) ─────────────────────────
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(new URL('/missing-db-config', request.url))
  }

  const { createServerClient } = await import('@supabase/ssr')
  let response = NextResponse.next({ request })
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    const authHeader = request.headers.get('authorization')
    const manualToken = authHeader?.replace('Bearer ', '') || request.cookies.get('access_token')?.value
    if (!manualToken) return NextResponse.redirect(new URL('/login', request.url))
    const { data: { user: tokenUser } } = await supabase.auth.getUser(manualToken)
    if (!tokenUser) return NextResponse.redirect(new URL('/login', request.url))

    const { data: profile } = await supabase.from('profiles').select('role, is_active, account_status').eq('id', tokenUser.id).single()
    if (profile && (!profile.is_active || (profile.account_status && profile.account_status !== 'active'))) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
    const userRole: UserRole = (profile?.role as UserRole) || 'member'
    if (ADMIN_ROUTES.some((r) => pathname.startsWith(r)) && userRole !== 'admin') return NextResponse.redirect(new URL('/dashboard', request.url))
    if (EDITOR_ROUTES.some((r) => pathname.startsWith(r)) && userRole !== 'admin' && userRole !== 'editor') return NextResponse.redirect(new URL('/dashboard', request.url))
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', tokenUser.id)
    requestHeaders.set('x-user-email', tokenUser.email ?? '')
    requestHeaders.set('x-user-role', userRole)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  const { data: profile } = await supabase.from('profiles').select('role, is_active, account_status').eq('id', user.id).single()
  if (profile && (!profile.is_active || (profile.account_status && profile.account_status !== 'active'))) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  const userRole: UserRole = (profile?.role as UserRole) || 'member'
  if (ADMIN_ROUTES.some((r) => pathname.startsWith(r)) && userRole !== 'admin') return NextResponse.redirect(new URL('/dashboard', request.url))
  if (EDITOR_ROUTES.some((r) => pathname.startsWith(r)) && userRole !== 'admin' && userRole !== 'editor') return NextResponse.redirect(new URL('/dashboard', request.url))

  const finalResponse = NextResponse.next({ request: { headers: new Headers(request.headers) } })
  response.cookies.getAll().forEach((cookie) => finalResponse.cookies.set(cookie.name, cookie.value))
  finalResponse.headers.set('x-user-id', user.id)
  finalResponse.headers.set('x-user-email', user.email ?? '')
  finalResponse.headers.set('x-user-role', userRole)
  return finalResponse
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial).*)',
  ],
}
```

- [ ] **Step 4: Chạy build để kiểm tra không có lỗi TypeScript**

```bash
pnpm build --webpack 2>&1 | tail -20
```

Expected: build thành công, không có TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add app/middleware.ts __tests__/middleware/verifyToken.test.ts
git commit -m "feat(middleware): add local JWT auth path, keep Supabase as fallback"
```

---

## Task 8: Login Page — Thay Supabase bằng API Fetch

**Files:**
- Modify: `apps/web/app/login/page.tsx`
- Modify: `app/login/page.tsx`

Login page gọi `supabase.auth.signInWithPassword()` và `supabase.auth.signUp()` trực tiếp từ browser. Cần thay bằng fetch đến API routes `/api/v1/auth/login` và `/api/v1/auth/register` (đã có sẵn).

- [ ] **Step 1: Đọc file login page hiện tại**

```bash
head -130 apps/web/app/login/page.tsx
```

- [ ] **Step 2: Thay nội dung `apps/web/app/login/page.tsx`** (phần `handleSubmit` function)

Thay toàn bộ `handleSubmit` function (từ `const handleSubmit = async` đến cuối `}`):

```typescript
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccessMessage(null)

    const authProvider = process.env.NEXT_PUBLIC_AUTH_PROVIDER || 'supabase'

    try {
      if (isLogin) {
        if (authProvider === 'local') {
          const res = await fetch('/api/v1/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          })
          const data = await res.json()
          if (!res.ok) {
            setError(data.error || 'Đăng nhập thất bại')
          } else {
            // Store access token in cookie for middleware
            document.cookie = `access_token=${data.access_token}; path=/; max-age=900; SameSite=Strict`
            router.push('/dashboard')
            router.refresh()
          }
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email, password })
          if (error) setError(error.message)
          else { router.push('/dashboard'); router.refresh() }
        }
      } else {
        if (password !== confirmPassword) {
          setError('Mật khẩu xác nhận không khớp.')
          setLoading(false)
          return
        }

        if (authProvider === 'local') {
          const res = await fetch('/api/v1/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          })
          const data = await res.json()
          if (!res.ok) {
            setError(data.error || 'Đăng ký thất bại')
          } else if (data.access_token) {
            document.cookie = `access_token=${data.access_token}; path=/; max-age=900; SameSite=Strict`
            router.push('/dashboard')
            router.refresh()
          } else {
            setSuccessMessage('Đăng ký thành công! Vui lòng chờ admin kích hoạt tài khoản.')
            setIsLogin(true)
            setConfirmPassword('')
            setPassword('')
          }
        } else {
          const { data, error } = await supabase.auth.signUp({ email, password })
          if (error) {
            if (error.message.includes('relation') && error.message.includes('does not exist')) {
              router.push('/setup'); return
            }
            setError(error.message)
          } else if (data.user?.identities && data.user.identities.length === 0) {
            setError('Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.')
          } else if (data.session) {
            router.push('/dashboard'); router.refresh()
          } else {
            const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password })
            if (!signInError && signInData.session) { router.push('/dashboard'); router.refresh() }
            else { setSuccessMessage('Đăng ký thành công! Vui lòng chờ admin kích hoạt tài khoản.'); setIsLogin(true); setConfirmPassword(''); setPassword('') }
          }
        }
      }
    } catch (err) {
      setError('An unexpected error occurred')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }
```

- [ ] **Step 3: Áp dụng cùng thay đổi cho `app/login/page.tsx`**

Nội dung `handleSubmit` giống hệt Step 2.

- [ ] **Step 4: Thêm `NEXT_PUBLIC_AUTH_PROVIDER` vào build args trong `docker-compose.yml`**

Thêm vào section `app.build.args`:
```yaml
        NEXT_PUBLIC_AUTH_PROVIDER: ${AUTH_PROVIDER:-local}
```

Và vào section `app.environment`:
```yaml
      NEXT_PUBLIC_AUTH_PROVIDER: ${AUTH_PROVIDER:-local}
```

- [ ] **Step 5: Build để kiểm tra**

```bash
pnpm build --webpack 2>&1 | tail -20
```

Expected: build thành công.

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/login/page.tsx app/login/page.tsx docker-compose.yml
git commit -m "feat(login): support local auth via API fetch when AUTH_PROVIDER=local"
```

---

## Task 9: next.config.ts — Cập Nhật CSP Headers

**Files:**
- Modify: `next.config.ts`

- [ ] **Step 1: Đọc CSP hiện tại**

```bash
grep -n "connect-src\|Content-Security" next.config.ts
```

- [ ] **Step 2: Cập nhật CSP trong `next.config.ts`**

Tìm dòng `connect-src` và thay bằng:

```typescript
          "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.resend.com",
```

→ khi `AUTH_PROVIDER=local`, Supabase URLs không còn cần thiết nhưng để compatibility:

```typescript
          "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.resend.com https://api.telegram.org https://openapi.zalo.me",
```

(Thêm Telegram và Zalo vào CSP để tránh warnings trong production)

- [ ] **Step 3: Commit**

```bash
git add next.config.ts
git commit -m "fix(csp): add Telegram and Zalo to connect-src CSP header"
```

---

## Task 10: Data Migration Scripts

**Files:**
- Create: `scripts/migrate-data.sh`
- Create: `scripts/migrate-storage.sh`

- [ ] **Step 1: Tạo `scripts/migrate-data.sh`**

```bash
#!/bin/sh
# =============================================================================
# Migrate database from Supabase cloud to local PostgreSQL
# Usage: bash scripts/migrate-data.sh
# Requires: pg_dump, psql, .env file with SUPABASE_DB_URL and DATABASE_URL
# =============================================================================

set -e

# Load .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

if [ -z "$SUPABASE_DB_URL" ]; then
  echo "ERROR: SUPABASE_DB_URL not set in .env"
  echo "Format: postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres"
  exit 1
fi

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL not set in .env"
  exit 1
fi

BACKUP_FILE="backup-$(date +%Y%m%d-%H%M%S).sql"

echo "==> Dumping from Supabase..."
pg_dump \
  --no-owner \
  --no-acl \
  --exclude-schema=auth \
  --exclude-schema=storage \
  --exclude-schema=realtime \
  --exclude-schema=graphql_public \
  --exclude-schema=pgbouncer \
  "$SUPABASE_DB_URL" > "$BACKUP_FILE"

echo "==> Dump saved to $BACKUP_FILE"
echo "==> Restoring to local PostgreSQL..."
psql "$DATABASE_URL" < "$BACKUP_FILE"

echo "==> Migration complete!"
echo "    Backup file: $BACKUP_FILE"
```

- [ ] **Step 2: Tạo `scripts/migrate-storage.sh`**

```bash
#!/bin/sh
# =============================================================================
# Migrate files from Supabase Storage to MinIO
# Usage: bash scripts/migrate-storage.sh
# Requires: mc (MinIO Client), .env file
# Install mc: https://min.io/docs/minio/linux/reference/minio-mc.html
# =============================================================================

set -e

if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

if [ -z "$NEXT_PUBLIC_SUPABASE_URL" ]; then
  echo "ERROR: NEXT_PUBLIC_SUPABASE_URL not set"
  exit 1
fi

if [ -z "$MINIO_ACCESS_KEY" ] || [ -z "$MINIO_SECRET_KEY" ]; then
  echo "ERROR: MINIO_ACCESS_KEY and MINIO_SECRET_KEY must be set"
  exit 1
fi

SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL}/storage/v1"
MINIO_URL="http://localhost:9000"

# Configure mc aliases
mc alias set supabase-src "$SUPABASE_URL" \
  "$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY" \
  "$SUPABASE_SERVICE_ROLE_KEY" 2>/dev/null || true

mc alias set minio-dst "$MINIO_URL" \
  "$MINIO_ACCESS_KEY" \
  "$MINIO_SECRET_KEY"

echo "==> Migrating avatars bucket..."
mc mirror supabase-src/avatars minio-dst/avatars || echo "  (avatars: skipped or empty)"

echo "==> Migrating photos bucket..."
mc mirror supabase-src/photos minio-dst/photos || echo "  (photos: skipped or empty)"

echo "==> Storage migration complete!"
```

- [ ] **Step 3: Làm scripts executable**

```bash
chmod +x scripts/migrate-data.sh scripts/migrate-storage.sh
```

- [ ] **Step 4: Commit**

```bash
git add scripts/migrate-data.sh scripts/migrate-storage.sh
git commit -m "feat(scripts): add DB and storage migration scripts from Supabase"
```

---

## Task 11: Env Configuration — Kích Hoạt Local Providers

**Files:**
- Modify: `.env.local` (development)

- [ ] **Step 1: Thêm biến mới vào `.env.local` (nếu chưa có)**

Mở `.env.local` và thêm/sửa:

```env
# ── Database (local PostgreSQL) ──────────────────────────────────────────────
DATABASE_URL=postgresql://giapha:changeme@localhost:5433/giapha_os
DIRECT_URL=postgresql://giapha:changeme@localhost:5433/giapha_os
DB_PROVIDER=prisma

# ── Auth (local JWT) ─────────────────────────────────────────────────────────
AUTH_PROVIDER=local
JWT_SECRET=your-secret-min-32-chars-change-this-now
NEXT_PUBLIC_AUTH_PROVIDER=local

# ── Storage (MinIO) ──────────────────────────────────────────────────────────
STORAGE_PROVIDER=minio
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=giapha_minio
MINIO_SECRET_KEY=your-minio-secret-change-this
MINIO_PUBLIC_URL=http://localhost:3000/storage
```

- [ ] **Step 2: Chạy Prisma migrations để tạo tables trong local PostgreSQL**

```bash
# Trước tiên đảm bảo PostgreSQL đang chạy
docker compose up -d postgres

# Chờ PostgreSQL healthy
sleep 5

# Push schema (development mode)
cd apps/api && DATABASE_URL="postgresql://giapha:changeme@localhost:5433/giapha_os" npx prisma db push
```

Expected: `Your database is now in sync with your Prisma schema.`

- [ ] **Step 3: Chạy dev server để test**

```bash
pnpm dev
```

Kiểm tra: `http://localhost:3000/login` — đăng ký tài khoản đầu tiên (tự động thành admin).

- [ ] **Step 4: Commit (chỉ commit .env.example, không commit .env.local)**

Tạo `.env.example` với template:

```env
# ── Database ─────────────────────────────────────────────────────────────────
DATABASE_URL=postgresql://giapha:changeme@localhost:5433/giapha_os
DIRECT_URL=postgresql://giapha:changeme@localhost:5433/giapha_os
DB_PROVIDER=prisma

# ── Auth ─────────────────────────────────────────────────────────────────────
AUTH_PROVIDER=local
JWT_SECRET=change-this-to-random-32-char-string
NEXT_PUBLIC_AUTH_PROVIDER=local

# ── Storage ──────────────────────────────────────────────────────────────────
STORAGE_PROVIDER=minio
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=giapha_minio
MINIO_SECRET_KEY=change-this-to-strong-secret
MINIO_PUBLIC_URL=https://your-domain.com/storage

# ── PostgreSQL ───────────────────────────────────────────────────────────────
POSTGRES_DB=giapha_os
POSTGRES_USER=giapha
POSTGRES_PASSWORD=changeme

# ── Application ──────────────────────────────────────────────────────────────
NEXT_PUBLIC_SITE_URL=https://your-domain.com
CRON_SECRET=change-this-to-random-secret
SITE_NAME=Gia Phả OS

# ── Email (optional) ─────────────────────────────────────────────────────────
RESEND_API_KEY=

# ── Bots (optional) ──────────────────────────────────────────────────────────
TELEGRAM_BOT_TOKEN=
ZALO_APP_ID=
ZALO_OA_SECRET=

# ── AI (optional) ────────────────────────────────────────────────────────────
OPENAI_API_KEY=
```

```bash
git add .env.example
git commit -m "docs(env): add .env.example for self-hosted PostgreSQL + MinIO setup"
```

---

## Task 12: End-to-End Verification

- [ ] **Step 1: Start all services**

```bash
docker compose up -d
docker compose ps
```

Expected: tất cả services `healthy` hoặc `running`.

- [ ] **Step 2: Chạy full test suite**

```bash
pnpm test
```

Expected: ≥340 tests pass.

- [ ] **Step 3: Build production image**

```bash
docker compose build app
```

Expected: build thành công không có lỗi.

- [ ] **Step 4: Test login flow**

Mở `https://giapha.go7s.net/login`, đăng ký tài khoản mới:
- Tài khoản đầu tiên → tự động thành admin
- Sau đăng ký → redirect `/dashboard`
- Reload → session còn nguyên

- [ ] **Step 5: Test file upload**

Vào `/dashboard/members`, tạo một member mới với avatar → ảnh phải hiển thị từ URL `giapha.go7s.net/storage/avatars/...`

- [ ] **Step 6: Test admin routes**

Truy cập `/admin/system-settings` → phải load được (không redirect về `/dashboard`).

- [ ] **Step 7: Final commit**

```bash
git add -A
git commit -m "feat: complete self-hosted migration — PostgreSQL + local auth + MinIO storage"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|-----------------|------|
| PostgreSQL in Docker | Task 1 |
| MinIO in Docker | Task 1 |
| MinIO Caddy proxy | Task 1 |
| MinIO storage provider | Task 4 |
| DB queries via Prisma | Task 2 — TABLE_TO_MODEL |
| Missing tables (families, family_members, system_settings) | Task 2 + Task 3 |
| auth_users, auth_sessions in schema.sql | Task 3 |
| Middleware local auth path | Task 7 |
| Login page local auth | Task 8 |
| familyAuth.ts migration | Task 5 |
| admin/system-settings migration | Task 6 |
| Data migration scripts | Task 10 |
| Env configuration | Task 11 |
| CSP headers update | Task 9 |
| End-to-end test | Task 12 |

**Placeholder scan:** Không có TBD/TODO.

**Type consistency:** `StorageProvider` interface (upload/delete/getPublicUrl) nhất quán qua tất cả tasks. `UserRole` type nhất quán trong middleware. `getDb()` return type `DatabaseAdapter` nhất quán.
