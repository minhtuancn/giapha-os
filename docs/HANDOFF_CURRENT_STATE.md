# Gia Phả OS - Current System State & Handoff

Tài liệu này ghi lại trạng thái hiện tại của hệ thống, luồng request từ domain đến máy chủ, các cấu hình đã được thay đổi và thông tin tài khoản test. Vui lòng đọc kỹ trước khi thực hiện các thay đổi tiếp theo.

## 1. Luồng truy cập (Traffic Flow)
* **Domain:** `https://giapha.go7s.net`
* **Nginx Proxy Manager (NPM):** Nhận request từ domain ở cổng `80/443`.
* **Forwarding:** NPM chuyển tiếp (proxy pass) toàn bộ request tới IP máy chủ backend: **`10.20.10.103`** tại **cổng `3200`**.
  * *Lưu ý trên NPM:* Cần bật `Force SSL`, `HTTP/2 Support`, và `Websockets Support`.

## 2. Cấu hình máy chủ Backend (`10.20.10.103`)
* **Tường lửa (UFW):** Cổng `3200/tcp` đã được mở (`sudo ufw allow 3200/tcp`).
* **Service Manager:** Next.js app được quản lý bởi **PM2** với tên tiến trình là `giapha-os`.
* **Lệnh khởi chạy (rất quan trọng):** 
  Phải load biến môi trường từ `.env.local` trước khi khởi chạy Next.js qua PM2 để tránh mất `JWT_SECRET` và các cấu hình database:
  ```bash
  cd /home/dev/giapha-os
  set -a && source .env.local && set +a && pm2 start node_modules/next/dist/bin/next --name "giapha-os" -- start --port 3200
  ```
* **CORS:** File `.env.local` đã được cập nhật `API_CORS_ALLOWED_ORIGINS` bao gồm cả `http://10.20.10.103:3200` và `http://localhost:3200`.

## 3. Database
* **PostgreSQL:** Chạy trong Docker container tên là `giapha-postgres` trên cổng `5434` của máy chủ.

## 4. Thông tin tài khoản Test (Admin)
Sử dụng tài khoản này để test các tính năng yêu cầu quyền Admin:
* **Email:** `vietkeynet@gmail.com`
* **Password:** `Vkn@181213`

## 5. Các lỗi đã được Fix (Context cho Agent tiếp theo)
Nếu agent tiếp theo phát triển tính năng, tuyệt đối KHÔNG revert (đảo ngược) các thay đổi này:
1. **Lỗi "Server Components render error" ở Cây gia phả:** 
   * *File:* `app/f/[slug]/tree/page.tsx`
   * *Fix:* Bảng `persons` và `relationships` KHÔNG có cột `family_id`. Đã sửa query thành fetch `branches` trước, sau đó fetch `persons` theo `.in("branch_id", branchIds)` và fetch `relationships` theo `.in("person_a", personIds)`.
2. **Lỗi bị logout khi truy cập `/families`:**
   * *File:* `proxy.ts` (Next.js Middleware)
   * *Fix:* Middleware trước đây bỏ qua việc set header `x-user-id` cho các `PUBLIC_ROUTES`. Đã sửa để middleware luôn verify token (nếu có) và set auth headers ngay cả khi truy cập public routes, giúp Server Components nhận diện được user đang login. Đồng thời bỏ `/families` khỏi blacklist `matcher`.
3. **Lỗi Cookie Cache trên Safari/iPhone:**
   * Nếu người dùng báo lỗi bị văng ra trang login liên tục khi đăng nhập trên điện thoại, nguyên nhân là do Safari cache lại Service Worker hoặc cookie cũ có chứa JWT token không hợp lệ (sai signature). Cần hướng dẫn người dùng **Xóa Website Data** của `giapha.go7s.net` trong Settings của iPhone và dùng Private Tab để test.