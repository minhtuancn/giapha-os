# Báo cáo sửa lỗi: Cây gia phả & /families logout & CORS IP trực tiếp

**Ngày:** 2026-07-22  
**Môi trường:** Local dev/production (10.20.10.103) - Next.js 16.2.6, PM2, Nginx Proxy Manager

---

## Tóm tắt các sự cố đã gặp

### 1. Lỗi "Request failed" khi đăng nhập qua IP trực tiếp (10.20.10.103:3000/3200)
**Triệu chứng:** Người dùng đăng nhập bằng tài khoản hợp lệ, không có thông báo lỗi nhưng trang reload ngay về `/login`.

**Nguyên nhân:** CORS không cho phép Origin `http://10.20.10.103:3000` (và sau đó là `http://10.20.10.103:3200`).  
File `utils/api/cors.ts` chỉ cho phép `http://localhost:3000`, `https://giapha.go7s.net` trong `HARDCODED_ORIGINS` và `.env.local` chỉ có `http://localhost:3000`, `http://localhost:8765`.  
Khi truy cập qua IP `10.20.10.103:3000/3200`, Origin header là `http://10.20.10.103:3000` (hoặc 3200) không khớp → trình duyệt chặn request CORS → API client nhận lỗi network → hiển thị `Request failed`.

**Khắc phục:** Cập nhật `.env.local` thêm Origin IP:
```env
API_CORS_ALLOWED_ORIGINS=https://giapha.go7s.net,http://localhost:3000,http://localhost:8765,http://10.20.10.103:3200
```
> Lưu ý: Khi đổi port (3000→3200), cập nhật lại IP:port tương ứng trong biến này.

---

### 2. Lỗi "An error occurred in the Server Components render" khi truy cập Cây gia phả
**Triệu chứng:** Bấm vào menu "Cây gia phả" → trang trắng, hiển thị thông báo lỗi Server Component render.

**Nguyên nhân:** File `app/f/[slug]/tree/page.tsx` thực hiện truy vấn:
```typescript
db.from("persons").select("*").eq("family_id", family.id)
db.from("relationships").select("*").eq("family_id", family.id)
```
Nhưng **bảng `persons` và `relationships` trong database KHÔNG có cột `family_id`**.
- Bảng `persons` chỉ có `branch_id` (FK tới `branches`)
- Bảng `branches` mới có `family_id`
- Bảng `relationships` chỉ có `person_a`, `person_b`, không có `family_id`

Khi query `.eq("family_id", ...)` → PostgreSQL báo lỗi column does not exist → throw exception → Next.js Server Component crash.

**Khắc phục:** Sửa `app/f/[slug]/tree/page.tsx` theo logic đúng:
1. Lấy danh sách `branchIds` thuộc `family.id` từ bảng `branches`.
2. Lấy `persons` theo `.in("branch_id", branchIds)`.
3. Lấy `relationships` theo `.in("person_a", personIds)` (trong đó `personIds` là ID của các persons vừa lấy).

---

### 3. Lỗi bấm "/families" bị logout (redirect về /login)
**Triệu chứng:** Đã đăng nhập thành công, bấm vào menu "Gia tộc" (`/families`) → trang redirect ngay về `/login`.

**Nguyên nhân:** Next.js Middleware (`proxy.ts`) xử lý `PUBLIC_ROUTES` (bao gồm `/families`) bằng cách `return NextResponse.next()` **ngay lập tức**, không kiểm tra token để set header `x-user-id`, `x-user-email`.  
Trong khi đó, Server Component `app/families/page.tsx` gọi `getUser()` đọc header `x-user-id` → nhận `null` → `redirect('/login')`.

**Khắc phục:** Sửa `proxy.ts`:
- Với các route trong `PUBLIC_ROUTES`, vẫn thực hiện kiểm tra token (nếu có).
- Nếu token hợp lệ → giải mã, lấy profile → set headers `x-user-id`, `x-user-email`, `x-user-role` trước khi `NextResponse.next()`.
- Cập nhật `matcher` config: Loại bỏ `/families` khỏi danh sách exception để middleware có cơ hội chạy.

---

### 4. Chuyển cổng Next.js từ 3000 sang 3200
**Lý do:** Cổng 3000 đang bị dùng bởi service khác (port 5174 trên Nginx) hoặc để tránh xung đột.

**Thực hiện:**
1. Cập nhật `.env.local`: Thêm `http://10.20.10.103:3200` vào `API_CORS_ALLOWED_ORIGINS`, thay thế `3000` bằng `3200` cho localhost.
2. Dừng PM2 process cũ (`pm2 delete 7`).
3. Khởi động lại Next.js qua PM2 trên cổng 3200:
   ```bash
   set -a && source .env.local && set +a && pm2 start node_modules/next/dist/bin/next --name "giapha-os" -- start --port 3200
   ```
3. Xác nhận: `ss -tulpn | grep 3200` → `LISTEN` trên `*:3200`.
4. Cập nhật Nginx Proxy Manager: Forward Port `3200` (thay vì 3000 hoặc 5174).

---

## Cập nhật cấu hình liên quan

| File | Thay đổi |
|------|----------|
| `.env.local` | `API_CORS_ALLOWED_ORIGINS=https://giapha.go7s.net,http://localhost:3200,http://localhost:8765,http://10.20.10.103:3200` |
| `app/f/[slug]/tree/page.tsx` | Rewrite query logic: dùng `branches` → `branchIds` → `persons` (by `branch_id`) → `relationships` (by `person_a`) |
| `proxy.ts` | Public routes vẫn verify token & set auth headers; remove `/families` khỏi `matcher` exclusion |
| `CLAUDE.md` | Cập nhật port production deployment từ 3000 → 3200, cập nhật UFW rule |
| Nginx Proxy Manager | Forward Port `3200` cho host `giapha.go7s.net` |

---

## Kiểm thử & Kết quả

| Test Case | Trạng thái |
|-----------|------------|
| `pnpm test:e2e --grep Authentication` | ✅ 4/4 passed |
| `pnpm test` (Jest) | ✅ 87 passed, 2 failed (unrelated: wizardHelpers, header-accessibility) |
| `curl http://localhost:3200/login` | ✅ 200 OK |
| `curl http://10.20.10.103:3200/api/v1/auth/login` | ✅ 200 OK, CORS header đúng |
| Playwright login flow (`test_login_flow.mjs`) | ✅ Đăng nhập thành công, redirect đúng dashboard |
| PM2 service `giapha-os` | ✅ Online, PID 290972, listening on :3200 |

---

## Hành động cần người dùng thực hiện (Production)

1. **Cấu hình Nginx Proxy Manager:**
   - Host `giapha.go7s.net` → Forward Port **3200** (IP: 10.20.10.103)
   - Bật SSL, Force SSL, Websockets Support

2. **Trên iPhone Safari:**
   - Xóa Website Data cho `giapha.go7s.net` (Settings → Safari → Advanced → Website Data → Delete)
   - Mở **Private Tab** → truy cập `https://giapha.go7s.net/login`
   - Đăng nhập: `vietkeynet@gmail.com` / `<mật khẩu lưu ngoài repo>`

3. **Kiểm tra:**
   - Đăng nhập thành công → chuyển hướng dashboard
   - Bấm "Cây gia phả" → hiển thị cây
   - Bấm "Gia tộc" → hiển thị danh sách, không logout

---

## Hành động tiếp theo (nếu cần)

- [ ] Cập nhật systemd service (nếu dùng systemd) để dùng port 3200: `sudo systemctl edit giapha-os` → sửa `ExecStart` port
- [ ] Cập nhật UFW: `sudo ufw allow 3200/tcp`
- [ ] Cập nhật `docs/DEPLOY_GO7S_SELFHOSTED.md` nếu có thay đổi cấu hình NPM/PM2/systemd