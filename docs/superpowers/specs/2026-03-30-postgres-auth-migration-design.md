# PostgreSQL + Auth.js Migration Design

## Goal

Migrate toàn bộ Supabase (Auth + DB + Storage) sang self-hosted stack:
PostgreSQL + Auth.js + MinIO. App chạy hoàn toàn trên máy chủ riêng,
không phụ thuộc Supabase cloud, latency auth/DB giảm từ 100-300ms xuống <5ms.

## Architecture

**Trước:**
```
Browser → Caddy → Next.js → Supabase Cloud (Auth + DB + Storage)
                                    ↑ 100-300ms latency/request
```

**Sau:**
```
Browser → Caddy → Next.js → PostgreSQL 16  (Prisma ORM)
                          → Auth.js v5     (session trong DB)
                          → MinIO          (S3-compatible storage)
                     ↑ cùng Docker network, <5ms
```

## Tech Stack

- **ORM:** Prisma (đã có sẵn, 30 models đầy đủ)
- **Auth:** Auth.js v5 (NextAuth) với Credentials provider
- **Storage:** MinIO với @aws-sdk/client-s3
- **DB:** PostgreSQL 16 Alpine
- **Password:** bcryptjs (đã có sẵn)
- **Infra:** Docker Compose + Caddy

## Foundation Đã Có Sẵn

Không cần tạo mới — project đã chuẩn bị:
- `apps/api/prisma/schema.prisma` — 30 models đầy đủ bao gồm `AuthUser`, `AuthSession`, `RefreshToken`, `LoginAttempt`
- `lib/auth/local-auth.ts` — local auth implementation
- `lib/storage/client.ts` — storage interface (chỉ cần thay implementation)
- `DATABASE_URL` env var đã config trong Prisma

---

## Section 1: Infrastructure Docker Compose

### Services

```yaml
services:
  caddy:      # HTTPS reverse proxy, ports 80/443
  app:        # Next.js, expose 3000 internal only
  postgres:   # PostgreSQL 16 Alpine, port 5432 internal
  minio:      # MinIO S3 storage, port 9000 internal, 9001 console local
  pgadmin:    # pgAdmin4, port 5050 bind 127.0.0.1 only
```

### Docker Network
Tất cả services trong `giapha_net`. Chỉ Caddy expose ra ngoài.

### Volumes
- `postgres_data` — persistent DB storage
- `minio_data` — persistent file storage

### PostgreSQL Init
`docker-compose.yml` mount `docs/schema.sql` vào `/docker-entrypoint-initdb.d/`
để tự động tạo schema khi container khởi động lần đầu.

### MinIO Buckets (tạo tự động khi startup)
- `avatars` — avatar người dùng, public read
- `photos` — ảnh người/mộ/sự kiện, public read
- `documents` — file đính kèm, private

### Caddy Storage Proxy
```caddy
handle /storage/* {
    uri strip_prefix /storage
    reverse_proxy minio:9000
}
```
File URLs dùng cùng domain: `https://giapha.go7s.net/storage/avatars/abc.jpg`

### Env Vars Mới
```env
DATABASE_URL=postgresql://giapha:password@postgres:5432/giapha
DIRECT_URL=postgresql://giapha:password@postgres:5432/giapha
MINIO_ENDPOINT=minio
MINIO_PORT=9000
MINIO_ACCESS_KEY=giapha_minio
MINIO_SECRET_KEY=<random-secret>
MINIO_PUBLIC_URL=https://giapha.go7s.net/storage
NEXTAUTH_SECRET=<random-secret>
NEXTAUTH_URL=https://giapha.go7s.net
```

---

## Section 2: Auth.js v5

### Config — `lib/auth/auth.config.ts`
- Provider: Credentials (email + password)
- Session strategy: `database` (stored in `auth_sessions` table)
- JWT: disabled — DB sessions cho phép revoke
- Adapter: Prisma adapter custom (dùng `auth_sessions`, `auth_users` tables)

### Session Object
```typescript
{
  user: {
    id: string
    email: string
    role: 'admin' | 'editor' | 'member'
    is_active: boolean
    account_status: 'active' | 'pending' | 'suspended'
  }
}
```

### Login Flow
```
signIn('credentials', { email, password })
  → bcrypt.compare(password, auth_users.password_hash)
  → Tạo session trong auth_sessions
  → Set httpOnly session cookie
  → Redirect /dashboard
```

### Registration Flow
```
POST /api/auth/register
  → Validate email unique
  → bcrypt.hash(password)
  → Insert auth_users + profiles
  → First user → role = 'admin' (giữ nguyên logic)
  → account_status = 'pending' (trừ first user)
```

### Middleware Rewrite
```typescript
// TRƯỚC
const { data: { user } } = await supabase.auth.getUser()

// SAU
const session = await auth()
const user = session?.user
```

### Files Thay Đổi

| File | Action | Ghi chú |
|------|--------|---------|
| `lib/auth/auth.config.ts` | Tạo mới | Auth.js config + Credentials provider |
| `app/api/auth/[...nextauth]/route.ts` | Tạo mới | Auth.js handler |
| `app/api/auth/register/route.ts` | Tạo mới | Registration endpoint |
| `app/middleware.ts` | Rewrite | `auth()` thay `supabase.auth.getUser()` |
| `app/login/page.tsx` | Sửa | `signIn('credentials')` thay Supabase |
| `utils/supabase/queries.ts` | Sửa | `getUser()` dùng `auth()` |
| `lib/auth/supabase-auth.ts` | Xóa | Thay bằng Auth.js |

---

## Section 3: MinIO Storage

### Storage Interface (giữ nguyên)
```typescript
interface StorageProvider {
  upload(bucket: string, path: string, file: Buffer, contentType: string): Promise<string>
  getPublicUrl(bucket: string, path: string): string
  remove(bucket: string, paths: string[]): Promise<void>
}
```

### Implementation — `lib/storage/minio.ts`
Dùng `@aws-sdk/client-s3` (S3-compatible với MinIO):
- `PutObjectCommand` — upload
- `DeleteObjectsCommand` — delete
- Public URL: `${MINIO_PUBLIC_URL}/${bucket}/${path}`

### Data Migration
```bash
# scripts/migrate-storage.sh
# 1. Download tất cả files từ Supabase Storage
# 2. Upload lên MinIO qua mc (MinIO Client)
mc mirror supabase/avatars minio/avatars
mc mirror supabase/photos minio/photos
```

### Files Thay Đổi

| File | Action |
|------|--------|
| `lib/storage/minio.ts` | Tạo mới |
| `lib/storage/client.ts` | Xóa |
| `scripts/migrate-storage.sh` | Tạo mới |
| `Caddyfile` | Thêm `/storage/*` proxy |

---

## Section 4: DB Query Migration (Supabase → Prisma)

### Prisma Client Singleton — `lib/db/prisma.ts`
```typescript
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }
export const prisma = globalForPrisma.prisma ?? new PrismaClient()
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
```

Thay thế `createServiceRoleClient()` và `createApiSupabaseClient()`.

### Pattern Migration
```typescript
// TRƯỚC — Supabase
const { data } = await db.from('persons')
  .select('id, name').eq('family_id', id)

// SAU — Prisma
const persons = await prisma.person.findMany({
  where: { family_id: id },
  select: { id: true, name: true }
})
```

### RLS → Server-Side Checks
RLS policies trong PostgreSQL được thay bằng checks trong từng Server Action/API route:
```typescript
const session = await auth()
if (!session) return { error: 'Unauthorized' }
if (session.user.role !== 'admin') return { error: 'Forbidden' }
```

### Scope
- `app/**/actions.ts` — ~20 files Server Actions
- `app/api/v1/**` — 36+ API routes
- `app/**/page.tsx` — Server Components có DB queries
- `utils/familyAuth.ts` — helper functions

### Schema Migration
```bash
# Sync Prisma schema với local PostgreSQL
npx prisma migrate deploy
# Hoặc cho môi trường dev:
npx prisma db push
```

---

## Section 5: Cleanup

Sau khi 4 bước trên hoàn thành và verified:

### Xóa
- `utils/supabase/` — toàn bộ thư mục
- `lib/auth/supabase-auth.ts`
- `lib/db/supabase-adapter.ts`
- Tất cả `@supabase/ssr`, `@supabase/supabase-js` từ `package.json`
- RLS policies khỏi `docs/schema.sql` (giữ triggers, functions cần thiết)

### Giữ Nguyên
- Resend, Telegram, Zalo, FCM integrations
- Tất cả UI components
- API routes structure
- Business logic
- Prisma schema models

### Env Vars Xóa
```env
# Xóa sau migration
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

---

## Data Migration Plan

### DB Migration
```bash
# 1. Export từ Supabase cloud (lấy connection string từ Supabase dashboard)
pg_dump --no-owner --no-acl $SUPABASE_DB_URL \
  --exclude-schema=auth \
  --exclude-schema=storage \
  --exclude-schema=realtime \
  -f backup-$(date +%Y%m%d).sql

# 2. Import vào PostgreSQL local
psql $LOCAL_DB_URL < backup-20260330.sql
```

### File Migration
```bash
# Dùng scripts/migrate-storage.sh
bash scripts/migrate-storage.sh
```

---

## Testing Checklist

- [ ] Login/logout hoạt động
- [ ] Registration hoạt động (first user = admin)
- [ ] Session persists sau reload
- [ ] Admin routes chỉ admin vào được
- [ ] File upload lưu vào MinIO
- [ ] File URLs accessible qua `giapha.go7s.net/storage/...`
- [ ] All 340 existing tests pass
- [ ] Middleware latency <10ms (đo bằng response headers)

---

## Rủi Ro & Mitigation

| Rủi ro | Mitigation |
|--------|-----------|
| Data loss khi migrate DB | Backup Supabase trước, giữ Supabase active đến khi verify xong |
| Auth.js session không tương thích | Test trên staging branch trước |
| File URLs cũ bị broken | Redirect `/storage/v1/object/public/*` → `/storage/*` trong Caddy |
| Prisma query khác behavior so với Supabase | Test từng module sau migrate |
