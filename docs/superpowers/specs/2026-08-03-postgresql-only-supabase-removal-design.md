# Spec: Chuyển Gia Phả OS sang PostgreSQL/Prisma thuần

## Mục tiêu

Loại bỏ Supabase khỏi runtime, build, cấu hình và tài liệu vận hành của Gia Phả OS. Ứng dụng chỉ sử dụng PostgreSQL qua Prisma, local JWT cho xác thực, Redis cho thu hồi token và MinIO hoặc local filesystem cho storage.

Supabase chỉ được giữ lại trong công cụ nhập dữ liệu lịch sử nếu dự án còn cần hỗ trợ chuyển dữ liệu. Các công cụ đó phải được tách rõ khỏi runtime production.

## Phạm vi

### Loại bỏ

- `@supabase/supabase-js` và `@supabase/ssr` khỏi dependencies.
- Biến môi trường, Docker build arguments, compose values và CI/CD references mang tiền tố `SUPABASE`.
- Client Supabase trực tiếp trong trang tưởng niệm công khai.
- Hướng dẫn Supabase trong setup, missing configuration, README và tài liệu vận hành hiện hành.
- Các mock/test helper mang tên Supabase khi chúng thực chất mô phỏng database adapter.

### Bảo toàn

- PostgreSQL, Prisma adapter, local JWT, Redis blacklist và MinIO/local storage.
- Fluent `DatabaseAdapter` để không phải viết lại toàn bộ API route.
- Migrations schema hiện có và dữ liệu PostgreSQL.
- Behavior public memorial: chỉ hiển thị `grave_records.public_memorial = true`.

### Không thuộc scope

- Kích hoạt Native PostgreSQL RLS trong đợt này.
- Viết lại toàn bộ `DatabaseAdapter` sang Prisma model calls.
- Xóa tài liệu lịch sử có giá trị truy vết; chúng được gắn nhãn historical hoặc giữ tại khu vực legacy.

## Kiến trúc đích

### Data access

`getDb()` luôn khởi tạo `PrismaAdapter`. Adapter tiếp tục cung cấp fluent query interface tương thích với các API routes hiện tại nhưng không còn public surface hay comment phụ thuộc Supabase.

### Authentication và sessions

`getAuth()` luôn trả về `LocalAuthProvider`. Next.js và Fastify đều dựa trên bảng local auth, mật khẩu bcrypt, JWT do `jose` ký và Redis để blacklist token/session khi logout. Các route Fastify auth hoặc invitation còn placeholder phải được hoàn chỉnh để không trả về thông báo yêu cầu Supabase.

### Storage

`getStorage()` chỉ chọn `MinioStorageProvider` hoặc `LocalStorageProvider`. Upload, download và delete đi qua storage provider, không dùng Supabase Storage.

### Public memorial

`app/memorial/[id]/page.tsx` dùng Prisma server-side để lấy grave public, person, events và photos. Metadata sử dụng cùng nguồn dữ liệu. Không sử dụng client/env public của database.

### Authorization

Middleware tiếp tục xác thực JWT, kiểm tra Redis blacklist và đưa identity/role vào request headers. API routes và server actions chịu trách nhiệm kiểm tra membership/family context. Native RLS được hoãn vì `SET LOCAL` cần transaction-scoped client; làm thiếu transaction isolation có thể tạo sai lệch tenant context.

## Thay đổi theo nhóm

1. **Runtime và dependencies**: Gỡ packages/env Supabase, cập nhật Docker, compose, scripts deploy/setup, pages setup/missing config, memorial và comments runtime.
2. **Fastify self-hosted API**: Thay auth/invitation placeholders bằng local auth/session implementation hoặc thống nhất route behavior với Next.js local auth.
3. **Scripts**: Chuyển script seed/demo/schema sang Prisma/PostgreSQL/local auth. Di chuyển script chỉ dùng để nhập từ Supabase vào `scripts/legacy/supabase-import/` và mô tả là one-time migration.
4. **Tests**: Đổi mock helper/database assertions theo terminology Prisma adapter; thêm test memorial public and unpublished guard; kiểm tra auth flows cần thiết.
5. **Docs**: Cập nhật README, deployment, architecture, environment examples và contributor guidance; đánh dấu historical docs để tránh mâu thuẫn với kiến trúc đích.

## Trình tự triển khai

1. Audit đầy đủ runtime/config/test/docs và phân loại các reference thành xóa, chuyển đổi hoặc historical.
2. Chuyển các runtime dependency nguy hiểm: memorial, config pages, build/deploy variables và packages.
3. Hoàn chỉnh Fastify local auth/invitation để không còn dependency logic Supabase.
4. Chuyển scripts seed/demo/schema và cô lập legacy import tools.
5. Dọn tests và tài liệu hiện hành.
6. Chạy lint, Jest, build và kiểm thử UI các flow public memorial/setup cùng auth/storage liên quan.

## Tiêu chí chấp nhận

- Không còn import `@supabase/*` hay biến `SUPABASE` trong runtime, build hoặc cấu hình production.
- Build không yêu cầu bất kỳ Supabase key nào.
- Login/refresh/logout/register/invitation self-hosted dùng local auth và Redis.
- Public memorial chỉ trả dữ liệu đã bật `public_memorial`.
- Storage chạy với MinIO/local filesystem.
- `pnpm lint`, tập Jest phù hợp và `pnpm build` hoàn tất.
- Tài liệu setup/deploy mới chỉ hướng dẫn PostgreSQL, Redis và MinIO/local storage.
