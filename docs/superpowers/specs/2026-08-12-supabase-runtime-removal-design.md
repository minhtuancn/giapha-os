# Spec 2: Loại bỏ Supabase khỏi Runtime

## Mục tiêu

Chuyển Gia Phả OS sang kiến trúc self-hosted thuần PostgreSQL/Prisma:

- Next.js và Fastify không cần Supabase để build hoặc chạy.
- Auth dùng local JWT + bcrypt/jose + Redis revocation.
- Data access dùng `getDb()`/Prisma adapter.
- Storage dùng MinIO hoặc local filesystem provider.
- Public memorial giữ nguyên behavior nhưng đọc qua Prisma và chỉ hiển thị bản ghi `public_memorial = true`.
- Supabase chỉ tồn tại trong công cụ import lịch sử nếu còn cần, tách khỏi production runtime.

Spec này kế thừa và cụ thể hóa `docs/superpowers/specs/2026-08-03-postgresql-only-supabase-removal-design.md`.

## Bằng chứng hiện tại

- `app/memorial/[id]/page.tsx` import trực tiếp `@supabase/supabase-js`, tạo anonymous client từ `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY`, đọc `grave_records`, `grave_events`, `grave_photos` và ghép URL Supabase Storage.
- CI hiện vẫn truyền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` trong lint, typecheck, Jest, build và E2E.
- `CLAUDE.md` hiện mô tả hai deployment mode (Supabase cloud và Prisma self-hosted); sau phase này phải đổi docs hiện hành sang PostgreSQL-first hoặc đánh dấu cloud mode là legacy nếu còn hỗ trợ dữ liệu cũ.
- `docker-compose.yml` runtime hiện dùng `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `STORAGE_PROVIDER=minio`, PostgreSQL, Redis và MinIO.
- `getDb()`/Prisma adapter, local auth, storage provider và Fastify API đã tồn tại; không viết lại fluent adapter trong phase này.

## Phạm vi

### Bao gồm

1. **Runtime imports và dependency**
   - Audit tất cả imports `@supabase/*`, `supabase-js`, env `SUPABASE_*`/`NEXT_PUBLIC_SUPABASE_*`.
   - Gỡ package Supabase khỏi `package.json`, workspace lockfile và build nếu không còn runtime/legacy import cần giữ ngoài workspace.
   - Nếu cần tool import lịch sử, di chuyển vào `scripts/legacy/supabase-import/`, không được import từ app/lib/components runtime.

2. **Public memorial**
   - Thay query Supabase trong `app/memorial/[id]/page.tsx` và `generateMetadata` bằng Prisma server-side hoặc `getDb()` adapter theo pattern đang dùng.
   - Giữ các query: public grave + person, grave events ordered by date, non-panorama grave photos.
   - Giữ 404 khi không có grave hoặc `public_memorial !== true`.
   - Storage URL đi qua configured provider/public base URL, không nối `NEXT_PUBLIC_SUPABASE_URL`.
   - Không expose private fields ngoài payload hiện có.
   - Tránh tạo hai nguồn query khác nhau giữa metadata và page; dùng helper server-side nhỏ nếu cần.

3. **Auth và provider selection**
   - `getAuth()` luôn chọn local provider trong production self-hosted.
   - Hoàn chỉnh route Fastify auth/invitation còn placeholder hoặc trả lời phụ thuộc Supabase.
   - Giữ refresh token hash/rotation/revocation hiện tại.
   - Không đổi cookie/JWT claims nếu không cần; nếu đổi phải có migration/compatibility test.

4. **Storage**
   - Tất cả avatar/photo/document/gallery upload/read/delete đi qua `getStorage()` provider.
   - MinIO public URLs/config dùng env hiện hành; local filesystem chỉ dùng khi provider được chọn rõ.
   - Kiểm tra URL generated không chứa Supabase host hoặc bucket API path.

5. **Config/CI/Docker/docs**
   - Xóa Supabase env khỏi `.env.example`, CI, Docker build args, compose, deploy scripts và setup/missing-config pages sau khi import audit xác nhận không cần.
   - Cập nhật README, `CLAUDE.md`, `AGENTS.md` nếu nội dung self-hosted/cloud mâu thuẫn; giữ historical docs truy vết nhưng đánh dấu legacy.
   - Build không fail khi không có Supabase keys.

6. **Tests**
   - Memorial public/unpublished/not-found test.
   - Metadata test cho person có/không avatar, năm sinh/mất.
   - Storage provider URL test, không tạo Supabase URL.
   - Local auth register/login/refresh/logout/invitation regression.
   - Static guard không cho import `@supabase/*` từ runtime directories và không cho `SUPABASE` env trong production workflow.

### Không bao gồm

- Native PostgreSQL RLS; cần transaction-scoped context design riêng.
- Viết lại toàn bộ `DatabaseAdapter` thành Prisma model calls.
- Thay đổi schema business không cần cho chuyển provider.
- Mở rộng memorial UI, thêm tính năng social/share ngoài behavior hiện có.
- Xóa historical import tool nếu dự án còn cần chuyển dữ liệu; chỉ cô lập và ghi rõ one-time use.

## Kiến trúc đích

```text
Next.js pages/API/server actions ─┐
                                  ├─ getDb() ─ PrismaAdapter ─ PostgreSQL
Fastify API ──────────────────────┘

Middleware/API ─ local JWT (jose) ─ Redis revocation
Uploads/reads ─ getStorage() ─ MinIO | local filesystem
Public memorial ─ server query ─ same adapter/provider stack
```

### Public memorial data contract

- Input: `person_id` từ route params.
- Select một `grave_records` có `person_id = id` và `public_memorial = true`.
- Include person fields đang được render.
- Load `grave_events` theo `grave_id`, tăng dần `event_date`, null date cuối.
- Load `grave_photos` theo `grave_id`, `is_panorama = false`, tăng dần `created_at`.
- Nếu không có record: `notFound()`.
- Không dùng service-role/anonymous Supabase client và không đọc public DB env.

### Storage URL contract

Provider trả URL hoặc key theo interface hiện tại. Page không tự biết backend storage. Nếu provider chỉ trả key, dùng helper public URL tập trung; không tạo template URL trong component/page.

## Migration và dữ liệu

- Không chạy migration DB chỉ để xóa Supabase runtime.
- Kiểm tra dữ liệu `grave_records`, `grave_events`, `grave_photos` và `storage_path` hiện có trước deploy.
- Nếu storage path từng chứa Supabase object path, viết one-time migration/normalization riêng; không âm thầm biến đổi path trong page.
- Backup PostgreSQL và MinIO trước khi đổi production image.
- Giữ image trước migration để rollback; rollback code không rollback dữ liệu storage đã chuyển.

## Error handling và bảo mật

- Public memorial trả 404, không trả stack trace hoặc lỗi DB chi tiết.
- Query Prisma/adapter lỗi phải đi qua error boundary/log server hiện có; không fallback sang Supabase.
- Kiểm tra `public_memorial` trong query, không query record trước rồi filter ở client.
- Không đưa DB URL, JWT secret, storage secret hoặc provider credentials vào client bundle.
- Không dùng anonymous/public client để bypass authorization cho dữ liệu không public.
- Không giữ Supabase service role key trong CI hoặc production env sau phase.

## Trình tự triển khai

1. Lập inventory import/env/package/docs và phân loại runtime, legacy import, historical.
2. Viết/điều chỉnh adapter query cho public memorial nếu API hiện tại chưa đủ.
3. Chuyển `app/memorial/[id]/page.tsx` và metadata sang Prisma/provider abstraction.
4. Chuyển storage URL generation và kiểm tra toàn bộ upload/download/delete paths.
5. Hoàn chỉnh Fastify auth/invitation placeholders phụ thuộc Supabase.
6. Xóa env/dependency/import runtime và cập nhật lockfile/CI/Docker/docs.
7. Thêm test regression và static guards.
8. Chạy lint, typecheck, Jest mục tiêu, build, smoke E2E memorial/auth/upload.
9. Deploy staging/self-hosted trước; kiểm tra URL, public guard, auth, storage; sau đó mới Coolify production.

## Test plan

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm test -- memorial
pnpm test -- auth
pnpm test -- storage
pnpm build
pnpm exec playwright test e2e/homepage-public.spec.ts e2e/auth.spec.ts
```

Static audit phải không có:

```bash
grep -R '@supabase\|NEXT_PUBLIC_SUPABASE\|SUPABASE_' app lib utils components apps/api .github Dockerfile docker-compose.yml scripts
```

Ngoại lệ chỉ được phép trong `scripts/legacy/supabase-import/` và historical docs có nhãn rõ.

## Acceptance criteria

- Không còn import `@supabase/*` trong `app`, `lib`, `utils`, `components`, `apps/api`.
- Không còn Supabase env trong runtime/build/CI/compose hiện hành; legacy import ngoại lệ được cô lập.
- `pnpm build` chạy không có Supabase keys.
- Public memorial lấy dữ liệu qua Prisma/adapter, chặn bản ghi chưa bật `public_memorial`.
- Metadata và page dùng cùng behavior/query contract.
- Ảnh memorial dùng storage provider, không tạo URL Supabase.
- Local login, refresh, logout, register và invitation pass regression tests.
- MinIO/local storage upload/read/delete pass.
- `pnpm lint`, typecheck, targeted Jest, build và memorial/auth smoke E2E pass.
- Tài liệu setup/deploy không còn hướng dẫn Supabase như runtime mặc định.

## Files dự kiến

| File/nhóm | Thay đổi |
|---|---|
| `app/memorial/[id]/page.tsx` | Prisma/adapter query + storage provider URL |
| `lib/db/*` | Chỉ bổ sung query capability nếu adapter thiếu |
| `lib/storage/*` | Chuẩn hóa public URL/provider contract nếu cần |
| `lib/auth/*`, `apps/api/src/routes/auth/*`, invitation routes | Loại bỏ Supabase dependency/placeholder |
| `package.json`, `pnpm-lock.yaml`, workspace package files | Gỡ dependency nếu audit cho phép |
| `.env.example`, Dockerfile, `docker-compose.yml` | Xóa Supabase runtime config |
| `.github/workflows/*` | Xóa Supabase env và thay bằng local mode env |
| `scripts/legacy/supabase-import/*` | Cô lập tool nhập lịch sử nếu còn cần |
| `__tests__/memorial/*`, `__tests__/lib/auth/*`, `__tests__/lib/storage/*` | Regression/static tests |
| `README.md`, `CLAUDE.md`, `AGENTS.md`, docs deploy/setup | Cập nhật kiến trúc và vận hành |
