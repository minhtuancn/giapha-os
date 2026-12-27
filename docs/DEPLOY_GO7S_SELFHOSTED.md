# Gia Phả OS — Deployment Thực Tế trên go7s.net (Self-Hosted, 10.20.10.103)

> **Tài liệu cũ.** Máy `10.20.10.103` không còn (kiểm tra 2026-12-27). Production chạy trên Coolify, xem [HANDOFF_CURRENT_STATE.md](HANDOFF_CURRENT_STATE.md).

Tài liệu này mô tả cấu hình deploy **thực tế đang chạy** cho domain `giapha.go7s.net`
tại thời điểm 2026-07-20. Mục tiêu: ghi lại chính xác những gì đã làm để có thể
reproduce / khôi phục khi cần.

---

## 1. Tổng quan hạ tầng

```
Internet
   │
   ▼
Router (WAN IP: 14.171.173.221, public DNS: giapha.go7s.net → vkn.drayddns.com → 14.171.173.221)
   │  port-forward 80/443
   ▼
OpenResty (gateway chính trên mạng LAN, server: nginx/openresty)
   │  reverse-proxy (Nginx Proxy Manager / OpenResty)
   │  Forward → 10.20.10.103:3000
   ▼
Host 10.20.10.103 (máy này)
   ├── systemd: giapha-os.service  → npx next start --port 3000
   ├── Docker: giapha-postgres     → localhost:5434
   └── Redis (host): localhost:6379  (chạy từ stack agentsmesh, đã có sẵn)
```

**Quan trọng:**
- Frontend (Next.js) **và** Backend API (`app/api/v1/*`) chạy **cùng port 3000** vì
  Next.js App Router xử lý cả trang và API routes.
- **Không có WebSocket** trong ứng dụng → NPM/OpenResty **không cần** bật WS support.
- NPM (OpenResty) proxy `giapha.go7s.net` → `10.20.10.103:3000` (HTTP, không phải HTTPS nội bộ).
- App tự phục vụ HTTPS qua Let's Encrypt certificate được terminate tại OpenResty.

---

## 2. Các port đã mở trên firewall (UFW)

UFW **đang bật**, policy mặc định `deny (incoming)`. Các port được phép:

| Port | Mục đích | Ghi chú |
|------|----------|---------|
| 22/tcp | SSH | |
| 80/tcp | HTTP (OpenResty) | |
| 3000/tcp | **giapha-os frontend** | MỞ THÊM 2026-07-20 |
| 6868/tcp | giapha-os (cho NPM docker-compose) | MỞ THÊM 2026-07-20 |
| 5434/tcp | PostgreSQL (chỉ Docker subnet) | |
| 6379 | Redis | đã có từ trước |
| 5173/5174/8000/8080/8088/9889 | các dịch vụ khác | |

Lệnh mở (đã chạy):
```bash
sudo ufw allow 3000/tcp comment "giapha-os frontend"
sudo ufw allow 6868/tcp comment "giapha-os proxy-port"
```

> ⚠️ **Nguyên nhân gốc của lỗi 504 trước đây**: UFW block port 3000 → NPM timeout → 504.
> Sau khi mở port 3000, domain trả 200.

---

## 3. PostgreSQL (Docker)

Container `giapha-postgres` chạy độc lập (không qua docker-compose của repo vì repo dùng
`postgres:5432` internal, còn máy này map ra `5434` để tránh conflict).

```bash
docker run -d \
  --name giapha-postgres \
  --restart unless-stopped \
  -e POSTGRES_DB=giapha_os \
  -e POSTGRES_USER=giapha \
  -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
  -p 5434:5432 \
  postgres:16-alpine
```

Kết nối: `postgresql://giapha:<password>@localhost:5434/giapha_os`

---

## 4. Redis

Redis đã chạy sẵn trên host (từ stack `agentsmesh-main-redis-1`, port `6379`).
App dùng `REDIS_URL=redis://localhost:6379` (không cần password trên localhost).

Kiểm tra: `redis-cli ping` → `PONG`

---

## 5. Biến môi trường (.env.local)

File `/home/dev/giapha-os/.env.local` (quan trọng nhất, Next.js tự load):

```
SITE_NAME="Gia Phả OS"
NEXT_PUBLIC_SITE_URL="https://giapha.go7s.net"
CRON_SECRET=giapha-cron-secret-2026
REDIS_URL="redis://localhost:6379"
DATABASE_URL=postgresql://giapha:<pw>@localhost:5434/giapha_os
DIRECT_URL=postgresql://giapha:<pw>@localhost:5434/giapha_os
DB_PROVIDER=prisma
AUTH_PROVIDER=local
JWT_SECRET=<64-hex-char secret>
STORAGE_PROVIDER=minio
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=giapha_minio
MINIO_SECRET_KEY=minio-secret-key
MINIO_PUBLIC_URL=http://localhost:9000/storage
OPENAI_API_KEY=
RESEND_API_KEY=
TELEGRAM_BOT_TOKEN=
ZALO_OA_SECRET=
ZALO_APP_ID=
API_CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8765
```

> ⚠️ **Lưu ý**: File `.env` (không phải `.env.local`) ban đầu trỏ
> `DATABASE_URL=...@postgres:5432/...` (Docker service name). Đã sửa thành
> `localhost:5434` để `prisma db push` / migrate chạy được trên host.

---

## 6. Database Schema & Migration Fixes

### 6.1 Vấn đề gặp phải

Các migration files có **tên bảng sai** (snake_case vs PascalCase):

| File | Lỗi | Sửa thành |
|------|-----|-----------|
| `prisma/migrations/20260716120000_branch_style/migration.sql` | `ALTER TABLE "branches"` | `ALTER TABLE "Branch"` |
| `prisma/migrations/20260716120001_ai_config/migration.sql` | `"ai_configs"`, `"families"`, `"bot_conversations"` | `"AiConfig"`, `"Family"`, `"BotConversation"` (có guard `IF EXISTS`) |
| `prisma/migrations/20260717090000_refresh_tokens/migration.sql` | `"refresh_tokens"`, FK `auth_users` | `"RefreshToken"` (bỏ FK, dùng IF NOT EXISTS) |

### 6.2 Cách áp dụng (DB mới, chưa có data)

Vì init migration lỗi thời (TEXT vs UUID cho `Family.id`), dùng `prisma db push`
thay vì `migrate deploy`:

```bash
cd /home/dev/giapha-os
npx prisma db push          # đồng bộ schema (tạo bảng snake_case qua @@map)
npx prisma generate         # regenerate client
```

Sau đó seed user test (xem mục 7).

---

## 7. Tài khoản test & dữ liệu mẫu

### 7.1 Super Admin (tạo riêng)
| Trường | Giá trị |
|--------|---------|
| Email | `vietkeynet@gmail.com` |
| Password | `<mật khẩu lưu ngoài repo>` |
| Role | `admin` (owner của family `Gia Phả Nguyễn`) |

### 7.2 Test user (cũ)
| Trường | Giá trị |
|--------|---------|
| Email | `test@test.com` |
| Password | `Test12345!` |
| Role | `editor` |

### 7.3 Dữ liệu mẫu (5+ đời)
Script seed: `scripts/seed_sample_data.sql` — tạo:
- **18 persons** trải dài **7 thế hệ**: Cụ kỵ (1895) → Kỵ (1920) → Ông Bà (1945) → Cha Mẹ (1970) → Con (1995) → Chắt (2020) → Chít (2024)
- **1 branch** `Chi Chính` (root = cụ kỵ)
- **25 relationships**: 4 hôn nhân + 21 cha-mẹ→con
- **5 custom events**: giỗ cụ, giỗ kỵ, sinh nhật ông/cha/con
- **1 family event**: Giỗ họ Nguyễn
- **1 grave record**: mộ cụ kỵ tại Bắc Ninh

Chạy:
```bash
PGPASSWORD=<pw> psql -h localhost -p 5434 -U giapha -d giapha_os -f scripts/seed_sample_data.sql
```

> ⚠️ Script dùng fixed UUIDs + `ON CONFLICT DO NOTHING` → chạy lại an toàn (idempotent).



| Trường | Giá trị |
|--------|---------|
| Email | `test@test.com` |
| Password | `Test12345!` |
| Role | `admin` |
| User ID | `00000000-0000-0000-0000-000000000001` |
| Family | `Gia Phả Test` (slug: `gia-phra-test`, public) |

Seed SQL (chạy 1 lần):
```sql
DO $$
DECLARE
  v_user_id UUID := '00000000-0000-0000-0000-000000000001';
  v_family_id UUID := '00000000-0000-0000-0000-000000000002';
  v_hash TEXT := '$2b$12$mnc9hgICW2wds0UUPlHE2eVapsTreGbNxF3IJmsT1QeyFxlDBm5oO';
BEGIN
  INSERT INTO auth_users (id, email, password_hash)
  VALUES (v_user_id, 'test@test.com', v_hash)
  ON CONFLICT (email) DO NOTHING;

  INSERT INTO profiles (id, role, is_active, account_status)
  VALUES (v_user_id, 'admin', true, 'active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO families (id, name, slug, created_by, is_public, status)
  VALUES (v_family_id, 'Gia Phả Test', 'gia-phra-test', v_user_id, true, 'active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO family_members (id, family_id, user_id, role)
  VALUES (gen_random_uuid(), v_family_id, v_user_id, 'owner')
  ON CONFLICT DO NOTHING;
END $$;
```

Chạy:
```bash
PGPASSWORD=<pw> psql -h localhost -p 5434 -U giapha -d giapha_os -f /tmp/seed_user.sql
```

Password hash được tạo bằng: `bcrypt.hashSync('Test12345!', 12)` (bcryptjs, BCRYPT_ROUNDS=12).

---

## 8. systemd Service (Auto-restart + Auto-start on boot)

File: `/etc/systemd/system/giapha-os.service`

```ini
[Unit]
Description=Gia Phả OS — Next.js 16 Vietnamese Genealogy App
Documentation=https://giapha.go7s.net
After=network.target

[Service]
Type=simple
User=dev
Group=dev
WorkingDirectory=/home/dev/giapha-os
Environment=NODE_ENV=production
ExecStart=/usr/bin/npx next start --port 3000
Restart=on-failure
RestartSec=5
TimeoutStartSec=60
TimeoutStopSec=30
StandardOutput=journal
StandardError=journal
SyslogIdentifier=giapha-os

[Install]
WantedBy=multi-user.target
```

Quản lý:
```bash
sudo systemctl enable giapha-os.service     # auto-start on boot
sudo systemctl start giapha-os.service      # start
sudo systemctl stop giapha-os.service       # stop
sudo systemctl restart giapha-os.service    # restart
sudo systemctl status giapha-os.service     # status
sudo journalctl -u giapha-os.service -f     # theo dõi logs
```

> ✅ Đã test: kill -9 process → systemd auto-restart sau 5s, domain vẫn 200.

---

## 9. Khởi động thủ công (không dùng systemd)

Dùng khi debug:
```bash
cd /home/dev/giapha-os
setsid npx next start --port 3000 >/tmp/giapha-3000.log 2>&1 &
disown
```

> ⚠️ `pnpm start` / `next start` trực tiếp sẽ bị bash tool timeout kill process.
> Dùng `setsid` + `disown` hoặc systemd để chạy nền bền vững.

---

## 10. Kiểm tra sức khỏe (Health Check)

```bash
# Local
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/login

# Domain (qua NPM)
curl -s -o /dev/null -w "%{http_code}" https://giapha.go7s.net/login

# API login
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"Test12345!"}'
```

Kỳ vọng: tất cả trả `200`.

---

## 11. Troubleshooting

| Triệu chứng | Nguyên nhân | Xử lý |
|-------------|-------------|-------|
| Domain 504 | UFW block port 3000 | `sudo ufw allow 3000/tcp` |
| Domain 504 | App chưa chạy | `sudo systemctl start giapha-os` |
| Login `AUTH_FAILED` | DB chưa seed user | Chạy seed SQL (mục 7) |
| Login `AUTH_FAILED` | PostgreSQL chưa chạy | `docker start giapha-postgres` |
| `P1001: Can't reach database` | `.env` trỏ `postgres:5432` | Sửa thành `localhost:5434` |
| `relation "branches" does not exist` | Migration sai tên bảng | Xem mục 6.1 |
| `next start` EADDRINUSE | Port 3000 bị chiếm | `lsof -i:3000` → kill process |
| Build/lint fail | Thiếu `JWT_SECRET` | Set 64-hex-char secret |

---

## 12. Backup & Restore (tham khảo)

```bash
# Backup DB
PGPASSWORD=<pw> pg_dump -h localhost -p 5434 -U giapha giapha_os > backup_$(date +%Y%m%d).sql

# Restore
PGPASSWORD=<pw> psql -h localhost -p 5434 -U giapha -d giapha_os < backup_YYYYMMDD.sql
```

---

## 13. Checklist khởi động lại toàn bộ hệ thống (sau reboot)

1. Docker daemon tự start (`--restart unless-stopped`):
   - `giapha-postgres` (port 5434)
2. Redis (host) đã chạy
3. systemd tự start `giapha-os.service` → port 3000
4. NPM/OpenResty (trên gateway) đã proxy sẵn → `giapha.go7s.net`

Verify:
```bash
curl -s -o /dev/null -w "%{http_code}" https://giapha.go7s.net/login   # expect 200
```

---

## 14. Ghi chú bảo mật

- JWT_SECRET phải là random 64-hex chars (đã set trong `.env.local`).
- Redis không set password trên localhost (chỉ bind localhost).
- UFW mặc định deny incoming — chỉ mở các port cần thiết.
- NPM proxy internal dùng HTTP (không HTTPS) — SSL terminate tại OpenResty gateway.
- Không commit `.env.local` / `.env` (chứa secrets).
