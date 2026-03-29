# ⚙️ Hướng Dẫn Admin

> Dành cho tài khoản có vai trò **Admin**.

---

## Phân Quyền

Giapha-OS có 3 vai trò:

| Vai trò | Xem | Thêm/Sửa | Xoá | Cài đặt |
|---------|-----|-----------|-----|---------|
| **Member** | ✅ | ❌ | ❌ | ❌ |
| **Editor** | ✅ | ✅ | ❌ | ❌ |
| **Admin** | ✅ | ✅ | ✅ | ✅ |

### Gán Quyền Người Dùng

**Dashboard → Người dùng** (`/dashboard/users`):
1. Xem danh sách tất cả tài khoản
2. Thay đổi vai trò: click dropdown bên cạnh tên → chọn role mới

Hoặc trực tiếp trong Supabase SQL Editor:
```sql
-- Gán Editor
UPDATE public.user_roles SET role = 'editor'
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'user@example.com');

-- Gán Admin
UPDATE public.user_roles SET role = 'admin'
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'admin@example.com');
```

---

## Cài Đặt Hệ Thống

**Dashboard → Cài đặt** (`/dashboard/settings`)

### Chia Sẻ Công Khai

Cho phép bất kỳ ai xem cây gia phả mà không cần đăng nhập:

1. Bật **"Chia sẻ công khai"**
2. Copy **link chia sẻ** (dạng `/public/[token]`)
3. Share link — người xem thấy danh sách thành viên (không thể chỉnh sửa)
4. Nhấn **"Tạo link mới"** để vô hiệu link cũ

### API Key

Dùng để tích hợp với các ứng dụng bên ngoài qua [REST API](API-Reference.md):

1. Bật **"REST API"**
2. Copy **API Key** (dạng `giapha_xxxx`)
3. Dùng trong header: `X-API-Key: giapha_xxxx`
4. Nhấn **"Tạo key mới"** để invalidate key cũ

### Email Thông Báo

Gửi email nhắc nhở sinh nhật / ngày giỗ:

1. Bật **"Thông báo email"**
2. Chọn **"Nhắc trước"**: 1 ngày / 3 ngày / 7 ngày
3. Thêm **địa chỉ email** nhận thông báo
4. Nhấn **"Gửi test email"** để kiểm tra
5. Cần cấu hình `RESEND_API_KEY` và `CRON_SECRET` trong env

---

## Lịch Sử Chỉnh Sửa (Audit Log)

**Dashboard → Lịch sử** (`/dashboard/history`) — chỉ Admin:

- Xem toàn bộ hành động: tạo, sửa, xoá thành viên
- Thông tin: thời gian, người thực hiện, loại thay đổi, nội dung trước/sau
- Lọc theo loại hành động hoặc thành viên

---

## Quản Lý Database Migration

**Dashboard → `/setup`**:

- Hiển thị trạng thái từng migration
- ✅ Đã áp dụng / ❌ Chưa áp dụng
- Hướng dẫn chạy migration còn thiếu

---

## Backup & Restore

### Backup Toàn Bộ (JSON — qua UI)

1. **Dashboard → Dữ liệu → Export → JSON**
2. Lưu file `giapha-backup-[date].json`
3. Backup định kỳ (khuyến nghị: mỗi tuần)

### Restore Từ Backup (JSON — qua UI)

1. **Dashboard → Dữ liệu → Import → JSON**
2. Chọn file backup
3. ⚠️ Import sẽ **ghi đè** dữ liệu hiện tại

### Backup Database (pg_dump — qua CLI)

Script `scripts/backup.sh` tạo bản backup PostgreSQL đầy đủ:

```bash
# Chạy từ thư mục gốc dự án
./scripts/backup.sh
```

**Cách hoạt động:**
- Đọc `DATABASE_URL` từ `.env.local` hoặc `.env`
- Tạo file backup dạng `backups/backup-YYYY-MM-DD-HHMMSS.dump` (custom format)
- Tự động giữ lại 7 bản backup gần nhất, xóa bản cũ
- Nếu đặt `AWS_S3_BUCKET` trong env, tự động upload lên S3

**Yêu cầu:** `pg_dump` phải được cài trên server (thường có sẵn với PostgreSQL client).

### Restore Database (pg_restore — qua CLI)

Script `scripts/restore.sh` khôi phục database từ file backup:

```bash
# Chạy từ thư mục gốc dự án
./scripts/restore.sh ./backups/backup-2026-03-29-143000.dump
```

**Cách hoạt động:**
- Đọc `DATABASE_URL` từ `.env.local` hoặc `.env`
- Yêu cầu xác nhận trước khi restore (vì sẽ ghi đè dữ liệu)
- Dùng `pg_restore --clean --if-exists` để DROP và tạo lại tables

> ⚠️ **Cảnh báo:** Restore sẽ **xóa toàn bộ dữ liệu hiện tại** trong database và thay bằng dữ liệu từ file backup.

### Backup Tự Động (Supabase)

Supabase Pro plan hỗ trợ Point-in-Time Recovery. Free plan có daily backup giữ 7 ngày.

Vào **Supabase → Database → Backups** để restore.

### Backup Tự Động (Cron)

Kết hợp `scripts/backup.sh` với crontab để backup hàng ngày:

```bash
# Mở crontab
crontab -e

# Thêm dòng sau (backup lúc 2:00 AM mỗi ngày)
0 2 * * * cd /path/to/giapha-os && ./scripts/backup.sh >> /var/log/giapha-backup.log 2>&1
```

---

## Bảo Mật

### Recommendations

- Chỉ cấp quyền **Admin** cho người thực sự cần
- Xoay **API Key** định kỳ (3–6 tháng)
- Bật **2FA** cho tài khoản Supabase
- Không share `SUPABASE_SERVICE_ROLE_KEY` — chỉ dùng phía server
- Đặt `CRON_SECRET` ngẫu nhiên đủ dài (≥32 ký tự)

### RLS (Row Level Security)

Tất cả bảng đều bật RLS. Chính sách:
- **Anon** (chưa đăng nhập): chỉ đọc dữ liệu khi public share được bật
- **Member**: chỉ đọc
- **Editor**: đọc + tạo mới + sửa (không xoá)
- **Admin**: toàn quyền

---

---

## Bot Telegram & Zalo

### Thiết Lập Bot Cho Nhánh Họ

**Dashboard → Cài đặt → Nhánh họ → [tên nhánh] → Bot**:

1. **Telegram Bot**:
   - Tạo bot qua @BotFather → lấy Bot Token
   - Dán token → **Đăng ký Webhook** (tự động cấu hình webhook URL)
   - Thêm bot vào nhóm Telegram của gia đình

2. **Zalo OA**:
   - Tạo Zalo Official Account → lấy Access Token
   - Dán token → **Lưu cài đặt**

### Cấu Hình AI Cho Bot

**Dashboard → Cài đặt → Nhánh họ → [tên nhánh] → Bot → AI**:

| Cài đặt | Mô tả |
|---------|-------|
| **Nhà cung cấp** | openai / anthropic / openrouter / litellm |
| **Model** | gpt-4o, claude-3-5-sonnet, v.v. |
| **API Key riêng (BYOK)** | Nhập key cá nhân — bypass giới hạn thuê bao |
| **System Prompt** | Tùy chỉnh nhân cách bot (mặc định: Trợ lý gia phả) |

### Nhắc Nhở Tự Động

Cron job chạy lúc 7:00 AM (GMT+7) mỗi ngày:
- **Lịch giỗ**: Nhắc 3 lần (7 ngày / 3 ngày / 1 ngày trước) + thông báo ngày giỗ
- **Sinh nhật**: Nhắc 1 ngày trước
- **Sự kiện họ tộc**: Nhắc 1 ngày trước

Cần đặt `CRON_SECRET` trong env và `SITE_URL` để bot gửi đúng địa chỉ.

---

## Quản Lý Super Admin

Tài khoản có `role = 'admin'` có thể truy cập **/admin**:

### Dashboard Admin (`/admin`)
- Tổng số gia đình / nhánh / bot đang hoạt động
- Thống kê request AI theo ngày

### Cài Đặt AI Platform (`/admin/ai-settings`)

Cho phép Admin cấu hình AI key dùng chung cho toàn platform:
- Mọi gia đình có thể dùng key này (trừ những gia đình dùng BYOK)
- Hỗ trợ: OpenAI, Anthropic, OpenRouter, LiteLLM

### Quản Lý Thuê Bao (`/admin/subscriptions`)

| Plan | AI Requests/tháng | Lưu trữ | Số Bot |
|------|------------------|---------|--------|
| **Free** | 100 | 100 MB | 1 |
| **Pro** | 1,000 | 1 GB | 5 |
| **Enterprise** | Không giới hạn | Không giới hạn | Không giới hạn |

Admin có thể thay đổi plan, đặt giới hạn tuỳ chỉnh và reset quota hàng tháng.

> **Kỹ thuật:** Rate limiting dùng PostgreSQL function `check_and_increment_ai_quota()` với `SELECT FOR UPDATE` — atomic, không có race condition khi nhiều request đồng thời.

### Reminder Logs (`/admin/reminder-logs`)

Xem lịch sử gửi nhắc nhở qua bot (giỗ, sự kiện, sinh nhật):

- **Thống kê:** Số lượt gửi thành công / thất bại / đang chờ
- **Bảng log:** Loại nhắc, platform, ngày lên lịch, thời gian gửi, chi tiết lỗi
- Giúp debug khi bot không gửi tin nhắc nhở

> **Ghi chú:** Nếu có lượt gửi thất bại, hệ thống sẽ tự động retry vào lần chạy cron tiếp theo (daily). Xem chi tiết lỗi trong cột "Lỗi" để troubleshoot (ví dụ: token bot hết hạn, chat_id sai).

---

## Cron Job Nhắc Nhở

### Cấu Hình Trên Vercel

Hệ thống nhắc nhở (giỗ, sinh nhật, sự kiện) chạy qua endpoint `/api/cron/reminders`, được cấu hình trong `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/reminders",
      "schedule": "0 7 * * *"
    }
  ]
}
```

Cron chạy lúc **7:00 AM UTC** hàng ngày (tương đương 14:00 GMT+7).

**Env vars cần thiết:**
- `CRON_SECRET` — Token bảo mật, ≥32 ký tự ngẫu nhiên. Vercel tự gắn vào header khi gọi cron.
- `SITE_URL` — URL production (ví dụ: `https://giapha-os.vercel.app`)

### Cấu Hình Self-Hosted (Không Dùng Vercel)

Nếu deploy bằng Docker/Coolify, dùng crontab hoặc systemd timer:

```bash
# Crontab: chạy lúc 7:00 sáng mỗi ngày (giờ server)
0 7 * * * curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" \
  https://your-domain.com/api/cron/reminders >> /var/log/giapha-cron.log 2>&1
```

### Xem Log Nhắc Nhở

Truy cập **`/admin/reminder-logs`** để xem:
- Thống kê: số lượt gửi thành công / thất bại / đang chờ
- Bảng log: loại nhắc, platform, ngày lên lịch, thời gian gửi, chi tiết lỗi
- Nếu có lượt thất bại, hệ thống tự retry vào lần cron tiếp theo

---

## Cấu Hình Thông Báo (Notifications)

### Email (Resend)

1. Đăng ký tại [resend.com](https://resend.com) → lấy API key
2. Đặt env var:
   ```
   RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
   ```
3. Verify domain gửi mail trong Resend → Domains
4. Bật thông báo email trong **Dashboard → Cài đặt → Thông báo email**
5. Test: **"Gửi test email"** trong Settings hoặc gọi thủ công:
   ```
   GET /api/notifications/send?token=YOUR_CRON_SECRET
   ```

### Telegram Bot

1. Tạo bot qua [@BotFather](https://t.me/BotFather) → lấy Bot Token
2. Vào **Dashboard → Cài đặt → Nhánh họ → [tên nhánh] → Bot**
3. Dán token → **Đăng ký Webhook** (tự động gọi Telegram `setWebhook` API)
4. Thêm bot vào nhóm Telegram của gia đình
5. Bot hỗ trợ lệnh: `/start`, `/help`, `/lichgio`, `/sukien`, `/giapha [tên]`

### Firebase Push Notifications (Mobile)

1. Tạo project Firebase → lấy Service Account JSON
2. Đặt env var:
   ```
   FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}
   ```
   Hoặc file path: `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json`
3. Thiết bị mobile đăng ký token qua `POST /api/v1/notifications/tokens`
4. Hệ thống tự gửi push notification khi có sự kiện (giỗ, sinh nhật, sự kiện họ tộc)

### Zalo OA

1. Tạo Zalo Official Account → lấy Access Token
2. Đặt env var `ZALO_OA_SECRET` để bật HMAC-SHA256 signature verification
3. Vào **Dashboard → Cài đặt → Nhánh họ → [tên nhánh] → Bot → Zalo** → dán token

---

## Email Mời Tham Gia (Invitations)

Khi admin tạo lời mời tại **Dashboard → Cài đặt → Quản lý Lời mời**, hệ thống tự động gửi email mời qua Resend nếu có email người nhận.

**Yêu cầu:**
- `RESEND_API_KEY` phải được cấu hình
- Domain gửi mail đã verify trong Resend

**Quy trình:**
1. Admin tạo invitation: chọn nhánh, vai trò, email, số lần dùng, ngày hết hạn
2. Hệ thống tạo token unique và gửi email chứa link `/join/[token]`
3. Người nhận click link → đăng ký tài khoản → tự động gán nhánh + vai trò
4. Nếu có phê duyệt bật, tài khoản mới cần admin duyệt trước khi active

---

## Troubleshooting

### Người dùng không thể đăng nhập

```sql
-- Kiểm tra user_roles
SELECT u.email, r.role
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id;

-- Thêm role nếu thiếu
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'member' FROM auth.users WHERE email = 'user@example.com'
ON CONFLICT DO NOTHING;
```

### Cây gia phả không hiển thị đúng

- Kiểm tra mỗi thành viên có ít nhất 1 quan hệ
- Thành viên không có quan hệ sẽ hiện ở gốc cây

### Email không gửi được

1. Kiểm tra `RESEND_API_KEY` đúng
2. Resend → Domains → verify domain gửi mail
3. Test thủ công: `GET /api/notifications/send?token=YOUR_CRON_SECRET`
4. Xem logs Coolify/Vercel để tìm lỗi
