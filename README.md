# Gia Tộc Số (Gia Phả Open Source)

> **Fork từ [homielab/giapha-os](https://github.com/homielab/giapha-os)** — Phát triển và mở rộng bởi [minhtuancn](https://github.com/minhtuancn/giapha-os).

Đây là mã nguồn mở cho ứng dụng quản lý gia phả dòng họ, cung cấp giao diện trực quan để xem sơ đồ phả hệ, quản lý thành viên và tìm kiếm danh xưng.

Dự án ra đời từ nhu cầu thực tế: cần một hệ thống Cloud để con cháu ở nhiều nơi có thể cùng cập nhật thông tin (kết hôn, sinh con...), thay vì phụ thuộc vào một máy cục bộ. Việc tự triển khai mã nguồn mở giúp gia đình bạn nắm trọn quyền kiểm soát dữ liệu nhạy cảm, thay vì phó mặc cho các dịch vụ bên thứ ba. Ban đầu mình chỉ làm cho gia đình sử dụng, nhưng vì được nhiều người quan tâm nên mình quyết định chia sẻ công khai.

Phù hợp với người Việt Nam.

## Mục lục

- [Các tính năng chính](#các-tính-năng-chính)
- [Demo](#demo)
- [Hình ảnh Giao diện](#hình-ảnh-giao-diện)
- [Tech Stack](#tech-stack)
- [Design System — Heritage Modern](#design-system---heritage-modern)
- [API](#api)
- [Triển khai (Deployment)](#triển-khai-deployment)
  - [Cách 1: Deploy nhanh lên Vercel (Miễn phí)](#cách-1-deploy-nhanh-lên-vercel-miễn-phí)
  - [Cách 2: Triển khai tự lưu trữ (Self-hosted) bằng Docker & Coolify](#cách-2-triển-khai-tự-lưu-trữ-self-hosted-bằng-docker--coolify)
  - [Cách 3: Chạy trên máy cá nhân](#cách-3-chạy-trên-máy-cá-nhân)
- [Backup & Restore](#backup--restore)
- [Tài khoản đầu tiên](#tài-khoản-đầu-tiên)
- [Xử lý lỗi khi đăng ký](#xử-lý-lỗi-khi-đăng-ký)
- [Phân quyền người dùng (User Roles)](#phân-quyền-người-dùng-user-roles)
- [Đóng góp (Contributing)](#đóng-góp-contributing)
- [Tuyên bố từ chối trách nhiệm & Quyền riêng tư](#tuyên-bố-từ-chối-trách-nhiệm--quyền-riêng-tư)
- [Giấy phép (License)](#giấy-phép-license)

## Các tính năng chính

- **Sơ đồ trực quan**: Xem gia phả dạng Cây (Tree) và Sơ đồ tư duy (Mindmap). Thuật toán O(n) tối ưu hiệu năng cho gia phả lớn.
- **Tìm danh xưng**: Tự động xác định cách gọi tên (Bác, Chú, Cô, Dì...) chính xác. Hỗ trợ 7 loại quan hệ: parent, step_parent, sibling, half_sibling, godparent, spouse, child.
- **Tuổi mụ**: Hiển thị tuổi mụ (tuổi truyền thống Việt Nam) bên cạnh tuổi dương lịch.
- **Quản lý thành viên**: Lưu trữ thông tin, avatar (tự động resize bằng sharp) và sắp xếp thứ tự nhánh dòng họ. Gắn thẻ ảnh (photo tags).
- **Quản lý quan hệ**: Quản lý các mối quan hệ trong gia phả (hỗ trợ các trường hợp đặc biệt như đa thê, đa phu,...).
- **Thống kê & Sự kiện**: Theo dõi ngày giỗ và các chỉ số nhân khẩu học của dòng họ. Stats aggregation tối ưu hiệu năng.
- **Quản lý mộ phần** *(v1.1)*: Lưu thông tin mộ, toạ độ GPS, ảnh mộ 360°, dòng thời gian an táng, nhắc Tết Thanh Minh. Hỗ trợ xóa mộ (grave DELETE).
- **Sinh phần** *(v1.9)*: Quản lý mộ chuẩn bị sẵn cho người còn sống (sinh phần / thọ phần).
- **Bản đồ mộ phần** *(v1.1)*: Xem vị trí toàn bộ mộ trên bản đồ, nhóm theo nghĩa trang. Marker mã màu theo trạng thái, autocomplete tìm kiếm nghĩa trang.
- **Trang tưởng niệm công khai** *(v1.1)*: Trang web công khai cho người đã mất, chia sẻ qua QR code. Mộ phần có thông tin nghĩa trang (tên, địa chỉ, GPS zoom tối đa, hình ảnh, người quản lý) *(v2.8.3)*.
- **Tưởng nhớ online** *(v2.8.2)*: Thắp hương, thắp nến, tặng hoa, để lại lời thăm hỏi trên trang mộ online — chỉ dành cho người đã mất; sinh phần (lăng chuẩn bị trước) không được tương tác.
- **Bia mộ 3D** *(v2.8.2)*: Mô phỏng 3D bia mộ bằng CSS ghép thông tin thật (tên, năm sinh–mất, chữ bia, màu theo giới tính).
- **Gia đình gợi ý** *(v2.8.3)*: Trang chi tiết thành viên hiển thị gọn cha mẹ, anh chị em ruột, con cái — click chuyển nhanh.
- **Can Chi & giỗ đầy đủ** *(v2.8.3)*: Hiển thị Can Chi năm (1981 = Tân Dậu), số năm đã mất, tuổi thọ; sự kiện lặp lại (Tảo mộ Thanh Minh, Rằm tháng Giêng/Bảy/Mười).
- **Xuất Gia Phả PDF toàn diện** *(v2.8.0)*: Wizard chọn gốc cây, lọc đời, ẩn dâu/rể/nữ, khổ giấy; PDF gồm cover, hướng dẫn, thống kê (tổng/nam/nữ/cặp đôi/độc thân <40/trẻ em/người già), cây theo nhánh, QR public, số trang cho in sách.
- **Export v2.0** *(v1.9)*: Xuất/nhập file JSON, CSV, GEDCOM 7.0, PDF, SVG. Hỗ trợ 40+ trường thông tin, bao gồm mộ phần và sự kiện. SVG export chất lượng cao cho in ấn.
- **Backup/Restore** *(v1.9)*: Script `backup.sh` và `restore.sh` — pg_dump + S3 để sao lưu và khôi phục toàn bộ database.
- **Bảo mật**: Phân quyền (Admin, Editor, Member), local JWT và PostgreSQL.
- **Đa thiết bị**: Giao diện hiện đại, tối ưu cho cả máy tính và điện thoại. Menu tài khoản gom điều hướng cá nhân, giao diện sáng/tối, trợ lý AI và ngôn ngữ; menu tràn giữ tìm kiếm và thao tác nhanh trên màn hình nhỏ.
- **Bộ lọc di động gọn gàng** *(v2.4.1)*: Danh sách thành viên có nút mở/đóng bộ lọc nâng cao, badge số điều kiện đang dùng, vẫn giữ sắp xếp, số kết quả và Reset luôn thấy.
- **Đa ngôn ngữ** *(v1.5)*: Giao diện hỗ trợ Tiếng Việt, English, 中文 (next-intl)
- **Bot Telegram / Zalo** *(v1.5)*: Mỗi nhánh họ có bot riêng — nhắc giỗ tự động, chat AI, tìm kiếm thành viên. Telegram hỗ trợ CRUD đầy đủ *(v1.9)*.
- **Thông báo đa kênh** *(v1.9)*: Email (Resend), Telegram bot, Firebase push notifications. Notification log API để theo dõi lịch sử.
- **Email cron job** *(v1.9)*: Vercel cron job gửi nhắc nhở hàng ngày — giỗ, sinh nhật, sự kiện. Email mời thành viên mới.
- **Trợ lý gia phả**: Kể về người thân bằng lời, trợ lý điền sẵn để bạn kiểm tra rồi mới lưu. Chạy được với mô hình AI trên máy của bạn (`LOCAL_AI_URL`, máy chủ tương thích OpenAI có gọi công cụ).
- **Tích Hợp AI** *(v1.5)*: Bot chat AI dùng OpenAI, Anthropic, OpenRouter hoặc LiteLLM. Hỗ trợ BYOK (tự nhập key riêng)
- **Mô hình SaaS** *(v1.9)*: Gói Free/Pro với trang marketing và bảng giá. Super Admin quản lý plan cho từng gia đình.

## Demo

- Demo: cấu hình `EXAMPLE_EMAIL` và `EXAMPLE_PASSWORD` trong môi trường triển khai.
- Tài khoản local: đặt `DEMO_ADMIN_EMAIL` và `DEMO_ADMIN_PASSWORD` trước khi chạy `node scripts/create-demo-user.mjs`.

## Hình ảnh Giao diện

![Dashboard](docs/screenshots/dashboard.png)

![Danh sách](docs/screenshots/list.png)

![Sơ đồ cây](docs/screenshots/tree.png)

![Mindmap](docs/screenshots/mindmap.png)

![Mindmap](docs/screenshots/stats.png)

![Mindmap](docs/screenshots/kinship.png)

![Mindmap](docs/screenshots/events.png)

More screenshots: [docs/screenshots/](docs/screenshots/)

## Cài đặt và Chạy dự án

Chỉ cần khoảng 10 -> 15 phút là bạn có thể tự dựng hệ thống gia phả cho gia đình mình.

---

## 1. Tạo Database PostgreSQL

1. Cài PostgreSQL 16 hoặc dùng PostgreSQL có sẵn trên máy chủ.
2. Tạo database `giapha_os` và user có quyền schema.
3. Ghi lại connection strings `DATABASE_URL` và `DIRECT_URL` để dùng ở bước tiếp theo.
4. Khi chạy Docker, `docker compose up -d postgres` tự khởi tạo database theo `.env`.

---

## Triển khai (Deployment)

### Cách 1: Deploy nhanh lên Vercel (Miễn phí)

1. Tạo tài khoản tại https://vercel.com nếu chưa có.
2. Import repository và cấu hình PostgreSQL bên ngoài (Neon, Railway hoặc PostgreSQL tự quản lý).
3. Điền `DATABASE_URL`, `DIRECT_URL`, `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma`, `JWT_SECRET`, `CRON_SECRET` và storage credentials.
4. Nhấn **Deploy** và chờ quá trình build hoàn tất.

Bạn sẽ có một đường link website để sử dụng ngay.

---

### Cách 2: Triển khai tự lưu trữ (Self-hosted) bằng Docker & Coolify

Ứng dụng hỗ trợ đóng gói Docker và có thể dễ dàng deploy lên VPS của bạn bằng Coolify:

1. Build docker image ở local (để tránh OOM trên VPS yếu):
   ```bash
   docker build -t giapha-os:prod -f Dockerfile .
   docker save giapha-os:prod | gzip > giapha-os-prod.tar.gz
   ```
2. Upload và load image lên VPS:
   ```bash
   scp giapha-os-prod.tar.gz root@your-vps-ip:/tmp/
   ssh root@your-vps-ip "docker load -i /tmp/giapha-os-prod.tar.gz"
   ```
3. Tạo ứng dụng trên Coolify:
   - Thêm Resource mới -> **Docker Compose**
   - Sử dụng file compose có sẵn (ví dụ: `postgres`, `redis`, `minio`, `app` trỏ đến image `giapha-os:prod`)
   - Cấu hình port mapping `3000:3000` cho container `app`
   - Cấu hình domain và HTTPS thông qua Reverse Proxy (Nginx Proxy Manager hoặc Traefik)
   - Thiết lập các biến môi trường bắt buộc (đặc biệt là `JWT_SECRET` và `CRON_SECRET`)

---

### Cách 3: Chạy trên máy cá nhân

Yêu cầu: máy đã cài [Node.js](https://nodejs.org/en) và [pnpm](https://pnpm.io/) (v10.31.0+)

1. Clone hoặc tải project về máy.
2. Đổi tên file `.env.example` thành `.env.local`.
3. Mở file `.env.local` và điền các giá trị đã lưu ở **bước 1**.

```env
DATABASE_URL="postgresql://user:password@localhost:5432/giapha_os"
DIRECT_URL="postgresql://user:password@localhost:5432/giapha_os"
AUTH_PROVIDER="local"
DB_PROVIDER="prisma"
STORAGE_PROVIDER="local"
JWT_SECRET="your-64-character-secret"

# Bảo mật cron job (khuyến khích đặt trong môi trường production)
CRON_SECRET="your-random-secret"

# AI Bot — tùy chọn
SITE_URL="https://your-domain.com"

# Demo mode — tùy chọn (chỉ tự động điền khi cả hai giá trị được cấu hình)
EXAMPLE_EMAIL="demo@example.com"
EXAMPLE_PASSWORD="change_this_demo_password"
DEMO_DOMAIN="your-demo-domain.vercel.app"

# Zalo OA — tùy chọn, bảo mật webhook bằng HMAC-SHA256
ZALO_OA_SECRET="your-zalo-oa-app-secret"
```

4. Cài thư viện

```bash
pnpm install
```

5. Chạy dự án

```bash
pnpm dev
```

Mở trình duyệt và truy cập: `http://localhost:3000`

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, React 19 Server Components) |
| Language | TypeScript (strict mode) |
| Database | PostgreSQL + Prisma |
| ORM | Prisma (API layer) |
| Styling | Tailwind CSS 4 (`@tailwindcss/postcss`) + **Heritage Modern Design System** |
| i18n | next-intl (vi, en, zh) |
| Visualization | D3.js (family tree), Leaflet (cemetery maps) |
| Image processing | sharp (avatar resize) |
| Icons | **@phosphor-icons/react (Duotone weight)** |
| Typography | **Playfair Display (headings) + Inter (body) + JetBrains Mono (mono)** |
| Email | Resend |
| Push notifications | Firebase Cloud Messaging |
| Package manager | pnpm 10.31.0 (monorepo workspaces) |
| Deployment | Vercel / **Coolify (Docker)** |
| CI/CD | GitHub Actions / Coolify API |
| Testing | Jest + Playwright |

## Heritage Modern Design System

**Gia Tộc Số** sử dụng hệ thống thiết kế **Heritage Modern** — sự kết hợp giữa truyền thống Việt (màu ngọc bích, vàng kim) và UI hiện đại, tối giản.

### Color Palette

| Role | Color | Tailwind | Hex | Usage |
|------|-------|----------|-----|-------|
| **Primary** | Teal/Jade | `teal-600` | `#0d9488` | Brand, buttons, links, focus rings |
| **Primary Hover** | Teal Dark | `teal-700` | `#0f766e` | Hover states |
| **Primary Light** | Teal | `teal-500` | `#14b8a6` | Badges, accents |
| **Primary Subtle** | Teal 100 | `teal-100` | `#ccfbf1` | Backgrounds, chips |
| **CTA / Accent** | Amber/Gold | `amber-500` | `#f59e0b` | Primary buttons only |
| **CTA Hover** | Amber Dark | `amber-600` | `#d97706` | Button hover |
| **Neutral** | Stone Warm | `stone-50` → `stone-950` | — | Text, borders, surfaces |
| **Success** | Emerald | `emerald-600` | `#059669` | Living status, success |
| **Warning** | Amber | `amber-600` | `#d97706` | Deceased, warnings |
| **Error** | Rose | `rose-600` | `#e11d48` | Errors, female gender dot |
| **Info** | Teal | `teal-600` | `#0d9488` | Info states |

### Typography

| Role | Font | Weight | Usage |
|------|------|--------|-------|
| **Headings** | Playfair Display | 400-700 | Page titles, section headers, brand name |
| **Body** | Inter | 400-600 | All body text, UI labels, forms |
| **Monospace** | JetBrains Mono | 400-500 | Code, IDs, technical data |

### Iconography

- **Library**: `@phosphor-icons/react` v2.1+
- **Weight**: `duotone` (primary), `fill` / `light` / `thin` (variants)
- **Color**: `currentColor` (inherits text color)
- **Replaced**: 100% Lucide React icons → Phosphor (142 files migrated)

### Component Patterns

| Pattern | Implementation |
|---------|----------------|
| **Buttons** | `.btn` (neutral), `.btn-primary` (teal), `.btn-accent` (amber CTA), `.btn-ghost`, `.btn-danger` |
| **Cards** | `.glass-panel` (backdrop-blur), `.card-elevated` (shadow-lg), `.hover-lift` (transform) |
| **Forms** | `.input-field` (focus: teal ring), `.label`, `.form-group` |
| **Badges** | `.badge-teal`, `.badge-amber`, `.badge-emerald`, `.badge-rose` |
| **Gender dots** | Emerald (♂), Rose (♀), Stone (unknown) — top-right of avatar |
| **Gradients** | `bg-gradient-to-br from-teal-500 to-teal-700` (primary), `from-amber-500 to-amber-600` (CTA) |

### Dark Mode

All colors have dark variants using `dark:` prefix. Primary shifts to `teal-400` on `stone-950` background. Glass panels use `dark:bg-stone-800/70`.

### Accessibility

- WCAG AA contrast (4.5:1) for all text on brand colors
- Focus visible rings: `focus-visible:ring-2 focus-visible:ring-teal-500`
- Reduced motion support via `prefers-reduced-motion`
- ARIA labels on all interactive icons

### Navigation & Profile Menu

Sau khi đăng nhập, `HeaderMenu` là nơi tập trung các thao tác theo tài khoản:

- Điều hướng nhanh tới Dashboard, Timeline, Bản đồ, Thư viện, Lịch, Tử vi, Phong thủy, Cài đặt và trang cá nhân theo quyền.
- Chuyển giao diện sáng/tối, mở Trợ lý AI và đổi ngôn ngữ Việt/English/中文.
- Chuyển gia phả từ Profile Menu hoặc menu tràn trên màn hình nhỏ; ở màn hình từ `sm` trở lên, bộ chọn gia phả nằm cạnh logo.
- Đóng menu bằng click ngoài hoặc `Escape`; thao tác bàn phím giữ focus bên trong menu và trả focus về nút tài khoản khi đóng.

Trên trang **Danh sách thành viên**, nút **Bộ lọc** chỉ hiện ở mobile/tablet nhỏ (`< lg`). Huy hiệu kèm theo thể hiện tổng điều kiện lọc đang hoạt động (từ khóa, loại thành viên, đời, chi nhánh hoặc khoảng năm sinh); các bộ điều khiển sắp xếp, số kết quả và Reset luôn hiển thị.

## API

The project exposes **30+ REST API endpoints** under `/api/v1/`, all requiring authentication:

- `/api/v1/export` — Export v2.0: JSON, CSV, GEDCOM 7.0, PDF, SVG (40+ person fields, graves, events)
- `/api/v1/persons`, `/api/v1/persons/[id]` — CRUD for family members
- `/api/v1/me` — Current user profile
- `/api/cron/reminders` — Reminders by email, Telegram and push, per family
- `/api/v1/notifications/log` — Notification history
- `/api/v1/stats` — Aggregated family statistics
- Telegram & Zalo bot webhooks (`/api/telegram/`, `/api/zalo/`)

## Backup & Restore

Database backup/restore scripts are provided in `scripts/`:

```bash
# Backup database to local file + S3
./scripts/backup.sh

# Restore from a backup file
./scripts/restore.sh <backup-file>
```

Both scripts use `pg_dump` and support S3-compatible storage. Configure `DATABASE_URL` and storage credentials in `.env.local` before running.

---

## Tài khoản đầu tiên

- Đăng ký tài khoản mới khi vào web lần đầu.
- Người đăng ký đầu tiên sẽ tự động có quyền **admin**.
- Các tài khoản đăng ký sau sẽ mặc định là **member**.

## Xử lý lỗi khi đăng ký

Sau khi cài đặt xong, nếu bạn gặp lỗi `Failed to fetch` khi đăng ký:

1. Kiểm tra API đang chạy và `DATABASE_URL` trỏ đúng PostgreSQL.
2. Kiểm tra `AUTH_PROVIDER=local`, `DB_PROVIDER=prisma` và `JWT_SECRET` đã được nạp.
3. Kiểm tra CORS origin trong `CORS_ORIGIN` khớp domain ứng dụng.
4. Xem log API và kiểm tra PostgreSQL/Redis đang hoạt động.

---

## Phân quyền người dùng (User Roles)

Hệ thống có 3 cấp độ phân quyền để dễ dàng quản lý ai được phép cập nhật gia phả:

1. **Admin (Quản trị viên):** Có toàn quyền đối với hệ thống.
2. **Editor (Biên soạn):** Cho phép thêm, sửa, xóa thông tin hồ sơ và các mối quan hệ.
3. **Member (Thành viên):** Chỉ có thể xem sơ đồ gia phả và các thống kê trực quan.

## Đóng góp (Contributing)

Dự án này là mã nguồn mở, hoan nghênh mọi đóng góp, báo cáo lỗi (issues) và yêu cầu sửa đổi (pull requests) để phát triển ứng dụng ngày càng tốt hơn.

### Nhà phát triển (Fork maintainer)

**Tên:** Minh Tuấn — Ninh Bình, Việt Nam  
**Email:** [vietkeynet@gmail.com](mailto:vietkeynet@gmail.com)  
**WhatsApp:** [0912 537 003](https://wa.me/84912537003)  
**GitHub:** [minhtuancn/giapha-os](https://github.com/minhtuancn/giapha-os)

### Dự án gốc (Upstream)

Dự án này được fork từ **[homielab/giapha-os](https://github.com/homielab/giapha-os)** và phát triển thêm nhiều tính năng mới (xem [Changelog](docs/wiki/Changelog.md) để biết chi tiết các thay đổi).

## Tuyên bố từ chối trách nhiệm & Quyền riêng tư

> **Dự án này chỉ cung cấp mã nguồn (source code). Không có bất kỳ dữ liệu cá nhân nào được thu thập hay lưu trữ bởi tác giả.**

- **Tự lưu trữ hoàn toàn (Self-hosted):** Khi bạn triển khai ứng dụng, toàn bộ dữ liệu gia phả (tên, ngày sinh, quan hệ, thông tin liên hệ...) được lưu trữ **trong PostgreSQL và storage do bạn quản lý**. Tác giả dự án không có quyền truy cập vào dữ liệu đó.

- **Không thu thập dữ liệu:** Không có analytics, không có tracking, không có telemetry, không có bất kỳ hình thức thu thập thông tin người dùng nào được tích hợp trong mã nguồn.

- **Bạn kiểm soát dữ liệu của bạn:** Mọi dữ liệu gia đình, thông tin thành viên đều nằm hoàn toàn trong PostgreSQL và storage mà bạn tạo và quản lý. Bạn có thể xóa, xuất hoặc di chuyển dữ liệu bất cứ lúc nào.

- **Demo công khai:** Trang demo tại `giapha-os-rose.vercel.app` sử dụng dữ liệu mẫu hư cấu, không chứa thông tin của người thật. Không nên nhập thông tin cá nhân thật vào trang demo.

## Giấy phép (License)

Dự án được phân phối dưới **Giấy phép MIT**.

- Bản quyền gốc: © 2024 [homielab](https://github.com/homielab/giapha-os)
- Bản quyền fork: © 2025–2026 [Minh Tuấn (minhtuancn)](https://github.com/minhtuancn/giapha-os)

Xem file [LICENSE](LICENSE) để biết toàn văn giấy phép.
