# Spec: Production Stability và Dev Parity

## Mục tiêu

Đưa Gia Phả OS về trạng thái có thể phát triển và deploy self-hosted đáng tin cậy:

- Dev cục bộ có PostgreSQL, Redis và MinIO tối thiểu để chạy đúng mode production.
- Readiness phản ánh đúng khả năng phục vụ, liveness chỉ phản ánh process còn sống.
- Full Jest suite chạy ổn định, không OOM, không mất hơn 30 phút vì worker/leak.
- CI kiểm tra đúng kiến trúc local JWT + Prisma + PostgreSQL, không phụ thuộc biến Supabase giả.
- Coolify chỉ route tới app đã sẵn sàng và có rollback rõ ràng.

## Bằng chứng hiện tại

- `GET /api/health/live` trả `200` độc lập database/external services tại `app/api/health/live/route.ts`.
- `GET /api/health/ready` kiểm tra PostgreSQL bắt buộc, Redis best-effort, trả `503` khi DB lỗi tại `app/api/health/ready/route.ts`.
- Máy dev hiện có Next.js `next-server` trên port `3000`, Redis/MinIO Docker nhưng không có PostgreSQL. `/api/health/live` trả `alive`; `/api/health/ready` trả `not_ready` với database `error`.
- `docker-compose.yml` đã có `app`, `postgres`, `redis`, `minio`, `minio-init`, `cron`, nhưng không có profile dev riêng.
- CI vẫn truyền `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` trong lint, typecheck, test, build và E2E dù các job dùng `AUTH_PROVIDER=local`/`DB_PROVIDER=prisma`.
- Full Jest hiện có 99 suites; lần chạy gần nhất: 998 tests pass, `AppShell.test.tsx` fail do worker OOM/termination. Tổng thời gian khoảng 32 phút.
- `jest.config.js` không giới hạn worker, không có `clearMocks`, `restoreMocks`, `detectOpenHandles` hoặc chiến lược teardown rõ ràng.

## Phạm vi

### Bao gồm

1. **Dev infrastructure**
   - Bổ sung cách khởi động PostgreSQL dev tương thích với Prisma schema.
   - Giữ data volume tách khỏi production và không phá volume hiện có.
   - Document đúng lệnh khởi động, migrate/push, seed và health check.

2. **Health contract**
   - Giữ liveness không phụ thuộc DB/Redis.
   - Chuẩn hóa readiness response, HTTP status, timeout và tên check.
   - DB là dependency bắt buộc; Redis giữ behavior best-effort nếu auth/logout vẫn có fallback đã định.
   - Thêm test route cho alive, ready khi DB ok/error/throw và Redis unavailable.

3. **Jest stability**
   - Reproduce OOM với lệnh hiện tại và lệnh giới hạn worker.
   - Tìm nguyên nhân trong `AppShell.test.tsx`, `AppShell`, `UserProvider`, mock module và teardown.
   - Sửa leak hoặc isolation issue tại nguồn; không chỉ tăng heap làm che lỗi.
   - Chọn worker mặc định phù hợp máy CI; cho phép chạy full suite dưới giới hạn thời gian hợp lý.
   - Bổ sung command CI rõ ràng cho unit/integration suite và diagnostic mode khi fail.

4. **CI/CD parity**
   - Xóa Supabase env khỏi job không cần Supabase sau khi kiểm chứng import graph.
   - Khai báo `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` ở đúng job.
   - Giữ PostgreSQL service cho test/E2E; Prisma generate và schema setup phải nhất quán.
   - Build test phải dùng cùng các env bắt buộc với Docker/Coolify.
   - Audit Docker workflow để build image không phụ thuộc runtime secret.

5. **Coolify operational gate**
   - Xác minh container healthcheck dùng liveness, còn routing/readiness dùng ready endpoint.
   - Ghi rõ deploy sequence: build image, push registry, pull trên server, recreate app, kiểm tra ready.
   - Ghi rõ rollback về image tag trước đó; không dùng `latest` làm điểm rollback.
   - Thêm checklist kiểm tra DB/Redis/MinIO trước khi route traffic.

### Không bao gồm

- Xóa Supabase runtime hoàn toàn; thuộc Spec 2, dùng nền từ `2026-08-03-postgresql-only-supabase-removal-design.md`.
- Thêm tính năng OCR, Calendar/Tử Vi hoặc AI.
- Refactor component lớn không liên quan test/health/deploy.
- Native PostgreSQL RLS.
- Thay đổi production database schema nếu không cần cho health/test.
- Deploy hoặc push code lên server thật trong phase thiết kế/implementation nếu chưa có xác nhận riêng.

## Kiến trúc và quyết định

### Dev compose

Ưu tiên dùng service `postgres` hiện có trong `docker-compose.yml` và `docker-compose.override.yml`, không tạo thêm database abstraction. Nếu override hiện tại chưa đủ để app host kết nối, bổ sung port mapping dev hoặc lệnh khởi động rõ ràng. Production compose giữ network nội bộ và không expose DB/Redis/MinIO public.

Lệnh chuẩn sau phase:

```bash
pnpm install
cp .env.example .env.local
pnpm db:up                 # hoặc lệnh compose tương đương được chốt trong implementation
cd apps/api && pnpm db:push
pnpm dev
```

Không thêm script wrapper nếu `docker compose up -d postgres redis minio minio-init` đã đủ rõ; chỉ thêm script khi cần tránh lặp lệnh hoặc sai thứ tự.

### Health endpoints

- `/api/health/live`: process sống → `200`, không gọi DB/Redis.
- `/api/health/ready`: DB thành công mới `200`; DB lỗi/timeout → `503`.
- Redis check không làm app fail readiness trong phase này, nhưng response phải phân biệt `ok` và `unavailable`.
- Response không trả secret, connection string hoặc chi tiết exception.
- Database probe dùng query nhẹ, không phụ thuộc dữ liệu business cụ thể nếu có thể thay `profiles` bằng probe adapter tối thiểu.

### Jest

Không dùng `--runInBand` làm command duy nhất vì sẽ che vấn đề worker isolation và làm CI chậm. Chốt worker giới hạn theo môi trường, ví dụ `--maxWorkers=50%`, sau khi đo trên CI. Test setup phải dọn mock, timer, Redis/DB client và module state. `--detectOpenHandles` chỉ là diagnostic command khi điều tra, không chạy mặc định.

Tiêu chí thành công là full suite pass ổn định ít nhất hai lần liên tiếp trên máy dev/CI với cùng command và không OOM. Nếu `AppShell.test.tsx` cần mock server/client boundary riêng, mock phải giữ hành vi UserProvider hiện tại và không tạo React tree/subscription không được unmount.

### CI

CI job phải phản ánh mode self-hosted. Env Supabase chỉ được giữ ở job còn import/runtime bắt buộc; nếu Spec 2 đã loại bỏ import cuối cùng thì xóa toàn bộ khỏi workflow. Không commit giá trị production. Test PostgreSQL dùng service container, Prisma `generate` trước `db push`, rồi Jest/E2E.

## Error handling và rollback

- DB chưa sẵn sàng: app có thể chạy nhưng readiness `503`; Coolify không route traffic.
- Redis chưa sẵn sàng: readiness thể hiện `unavailable`; logout/revocation behavior phải theo fallback đã có, không giả báo `ready` nếu auth cần Redis bắt buộc.
- Migration/schema lỗi: dừng trước bước route traffic, giữ image trước đó chạy.
- Build lỗi: không push tag production.
- Health check fail sau deploy: xem logs, kiểm tra dependency, rollback image tag trước đó; không xóa volume.
- Không dùng `docker compose down -v` trong tài liệu vận hành thông thường.

## Test plan

### Unit/integration

- Health live: status 200, không gọi DB.
- Health ready: DB ok → 200; DB error/throw → 503; Redis ok/unavailable/error → response đúng và không làm sai DB status.
- AppShell: authenticated user/profile, missing profile, guest; chạy riêng và full suite.
- Prisma adapter probe: query connection fail trả error không làm throw không kiểm soát.
- Redis client: ping và unavailable behavior.

### Commands

```bash
pnpm lint
pnpm test -- --runInBand
pnpm test -- --maxWorkers=50%
pnpm test -- AppShell.test.tsx --runInBand
pnpm build
pnpm exec playwright test e2e/smoke.spec.ts
```

`--runInBand` chỉ dùng diagnostic/baseline; command CI chính phải là worker-limited sau benchmark. E2E cần app build và PostgreSQL test service.

### Acceptance criteria

- Dev `GET /api/health/live` trả `200`.
- Dev có PostgreSQL và `GET /api/health/ready` trả `200` sau schema setup.
- Không có PostgreSQL thì readiness trả `503`, không làm liveness fail.
- Full Jest: 99 suites pass, không OOM, không worker terminated, thời gian dưới 10 phút trên CI runner chuẩn.
- `pnpm lint`, `pnpm build`, smoke E2E pass.
- CI không truyền Supabase env dư thừa sau khi import audit xác nhận không cần.
- Docker/Coolify checklist có health, dependency, deploy và rollback steps.
- Không mất dữ liệu volume, không expose DB/Redis/MinIO public.

## Files dự kiến

| File | Thay đổi |
|---|---|
| `docker-compose.override.yml` hoặc `docker-compose.dev.yml` | Kết nối PostgreSQL dev và port mapping cần thiết |
| `.env.example` | Env local self-hosted tối thiểu, không mâu thuẫn production |
| `app/api/health/live/route.ts` | Chỉ sửa nếu contract/test yêu cầu |
| `app/api/health/ready/route.ts` | Probe/timeout/response contract |
| `__tests__/api/health/*` | Test health paths |
| `__tests__/components/AppShell.test.tsx` | Fix isolation/teardown OOM root cause |
| `jest.config.js` / `package.json` | Worker/stability command tối thiểu |
| `.github/workflows/ci.yml` | Env và test/build parity |
| `.github/workflows/docker.yml` | Build/deploy health gate nếu cần |
| `docs/DEPLOYMENT.md` hoặc docs vận hành hiện hành | Dev/prod health và rollback checklist |

## Thứ tự triển khai

1. Baseline health, Jest riêng/full, lint, build; lưu thời gian và lỗi.
2. Khởi động PostgreSQL dev, xác nhận readiness.
3. Thêm health tests và sửa health contract nếu cần.
4. Điều tra/fix `AppShell.test.tsx` OOM; benchmark worker limit.
5. Đồng bộ CI env và test commands.
6. Kiểm tra Docker/Coolify health gate và rollback docs.
7. Chạy acceptance suite hai lần liên tiếp.
8. Chuyển sang Spec 2 chỉ khi tất cả gate pass.
