# Spec: Loại bỏ Supabase, tích hợp PostgreSQL + Redis + Native RLS

## Context
Dự án Gia Phả OS đang chạy dual-mode auth (Supabase và Local JWT) cùng dual-mode DB (Supabase client và Prisma). Việc duy trì Supabase tạo ra sự phức tạp lớn về kiến trúc, tăng độ trễ mạng (100-300ms) và phụ thuộc vào Cloud bên thứ ba. Nhằm tối ưu hóa hiệu năng, giảm sự phức tạp của code và tự chủ hạ tầng, dự án sẽ loại bỏ hoàn toàn Supabase, chuyển sang sử dụng PostgreSQL làm cơ sở dữ liệu duy nhất (thông qua Prisma), Redis làm session store / cache layer, và thiết lập Native Row-Level Security (RLS) trực tiếp trên PostgreSQL để phân quyền dữ liệu.

---

## 1. Kiến trúc Đề xuất

### 1.1 Khối dữ liệu & Auth (Database & Authentication)
- **Database ORM**: Chỉ sử dụng Prisma Client (loại bỏ `SupabaseAdapter`).
- **Auth Provider**: Chỉ sử dụng Local JWT auth (`lib/auth/local-auth.ts`), loại bỏ `SupabaseAuthProvider`.
- **Token Storage**: Cookie `access_token` (HTTP-only, SameSite=Strict, Secure).
- **Session & Blacklist**: Sử dụng Redis để quản lý Refresh Token và Blacklist access token khi người dùng đăng xuất (signOut).

### 1.2 Luồng Middleware & Phân quyền (Routing & Native RLS)
1. **Next.js Middleware** (`middleware.ts` tại root):
   - Đọc JWT từ header hoặc cookie.
   - Giải mã JWT bằng `jose` và key `JWT_SECRET`.
   - Kiểm tra email/role người dùng trong `profiles` DB (truy vấn qua Prisma).
   - Kiểm tra blacklist trên Redis.
   - Bổ sung header: `x-user-id`, `x-user-email`, `x-user-role`.
2. **Native PostgreSQL RLS**:
   - PostgreSQL RLS hoạt động dựa trên tham số transaction context.
   - Khi Prisma thực thi câu lệnh, nó sẽ gửi thiết lập session context trước:
     `SET LOCAL app.current_user_id = 'user-uuid';`
     `SET LOCAL app.current_user_role = 'member';`
   - SQL Policies được định nghĩa trực tiếp trên PostgreSQL (qua Prisma migrations) để filter tự động theo `app.current_user_id` và `app.current_user_role`.

---

## 2. Chi tiết thực hiện

### 2.1 Loại bỏ các File Supabase
Xóa bỏ hoàn toàn các thư mục và file:
- `utils/supabase/` (api.ts, client.ts, middleware.ts, public.ts, queries.ts, server.ts)
- `lib/auth/supabase-auth.ts`
- `lib/db/supabase-adapter.ts`
- `lib/storage/supabase-storage.ts`

### 2.2 Đồng nhất Auth và DB Layer
- Sửa `lib/auth/index.ts` để luôn trả về `LocalAuthProvider`.
- Sửa `lib/db/index.ts` để luôn trả về `PrismaAdapter`.
- Sửa `lib/storage/index.ts` để mặc định trả về `LocalStorageProvider` hoặc `MinIOStorageProvider`, loại bỏ option `SupabaseStorageProvider`.

### 2.3 Middleware (Root `middleware.ts`)
- Di chuyển logic middleware đã tối ưu của `proxy.ts` ra root `middleware.ts`.
- Xóa `proxy.ts` và `app/middleware.ts`.
- Cấu hình Next.js tự động nhận diện root `middleware.ts`.

### 2.4 Cấu hình Redis Session Store
- Tích hợp client Redis (dùng `ioredis` hoặc `redis` package).
- Quản lý refresh token blacklist và active sessions trên Redis.
- TTL cho access token: 15 phút. TTL cho refresh token: 30 ngày (lưu trên Redis).

### 2.5 Thiết lập Native RLS trên PostgreSQL
- Tạo migration SQL thiết lập RLS. Ví dụ cho bảng `persons`:
  ```sql
  -- Kích hoạt RLS
  ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
  
  -- Tạo hàm helper lấy context
  CREATE OR REPLACE FUNCTION app.current_user_id() RETURNS UUID AS $$
    SELECT current_setting('app.current_user_id', true)::UUID;
  $$ LANGUAGE sql STABLE;

  CREATE OR REPLACE FUNCTION app.current_user_role() RETURNS TEXT AS $$
    SELECT current_setting('app.current_user_role', true);
  $$ LANGUAGE sql STABLE;
  
  -- Tạo policy phân quyền
  CREATE POLICY persons_member_policy ON persons
    FOR SELECT
    USING (
      app.current_user_role() = 'admin' OR
      app.current_user_role() = 'editor' OR
      (app.current_user_role() = 'member' AND privacy_level = 'public')
    );
  ```
- **Prisma Extension**: Viết một Prisma Extension để tự động thực thi `SET LOCAL app.current_user_id` và `app.current_user_role` trước mỗi câu truy vấn nếu có context của user.

---

## 3. Kế hoạch kiểm thử (Test Plan)

### 3.1 Unit Testing
- Test `LocalAuthProvider` với các mock DB hoàn chỉnh (Prisma mock).
- Test class `PrismaAdapter` bảo đảm tất cả các table mapping (`gallery_items`, `api_keys`, v.v.) hoạt động tốt.

### 3.2 Integration Testing
- Test Auth Flow: Đăng ký → Đăng nhập → Nhận JWT → Truy cập Dashboard (qua Middleware) → Đăng xuất (Blacklist trên Redis).
- Test Native RLS: Sử dụng một test database chạy thực tế.
  - Set context user là `member`, query bảng `persons` → xác nhận chỉ nhận dữ liệu public.
  - Set context user là `admin`, query bảng `persons` → xác nhận nhận toàn bộ dữ liệu.

---

## 4. Biến môi trường mới (Environment Variables)
Cần bổ sung vào `.env.local`:
```env
REDIS_URL="redis://localhost:6379"
JWT_SECRET="random_strong_secret_key"
```
Loại bỏ:
```env
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```
