# Multi-Family (Đa Gia Phả) — Design Spec

**Ngày:** 2026-03-30
**Trạng thái:** Approved
**Phiên bản mục tiêu:** v2.0.0

---

## Tổng quan

Cho phép mỗi tài khoản sở hữu và tham gia nhiều gia phả độc lập (họ nội, họ ngoại, họ vợ/chồng...). System Admin có thể tạo gia phả mẫu/cộng đồng để người dùng tìm kiếm, gia nhập, hoặc clone về tài khoản cá nhân.

---

## Phần 1 — Kiến trúc Routing & Navigation

### URL Structure

```
/                              → Landing page
/families                      → My Families (trang chủ sau login)
/families/new                  → Wizard tạo gia phả mới
/families/community            → Khám phá gia phả cộng đồng

/f/[slug]/dashboard            → Dashboard của gia phả
/f/[slug]/members              → Thành viên
/f/[slug]/lineage              → Cây gia phả
/f/[slug]/branches             → Chi/nhánh
/f/[slug]/events               → Sự kiện
/f/[slug]/settings             → Cài đặt gia phả
/f/[slug]/settings/delete      → Archive/xóa gia phả
```

### Navigation

- **Sidebar trái:** Icon các gia phả user đang tham gia (như Slack workspace icons) + nút "+" tạo mới
- **Header:** Tên gia phả hiện tại + breadcrumb điều hướng
- **/families:** Grid card tất cả gia phả, phân 3 tab: "Của tôi / Đã tham gia / Cộng đồng"

### Backward Compatibility

Route `/dashboard/*` cũ redirect sang `/f/[default-slug]/dashboard/*` nếu user chỉ có 1 gia phả — không breaking change cho user hiện tại.

---

## Phần 2 — Data Model & Phân quyền

### Thay đổi bảng `families`

Bổ sung các cột:

```sql
-- Thêm nullable trước, generate cho data cũ, rồi mới set NOT NULL
ALTER TABLE families ADD COLUMN slug TEXT UNIQUE;
UPDATE families SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))
  || '-' || substr(id::text, 1, 8) WHERE slug IS NULL;
ALTER TABLE families ALTER COLUMN slug SET NOT NULL;
ALTER TABLE families ADD COLUMN status        TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'archived', 'deleted'));
ALTER TABLE families ADD COLUMN archived_at   TIMESTAMPTZ;
ALTER TABLE families ADD COLUMN deleted_at    TIMESTAMPTZ;  -- soft delete
ALTER TABLE families ADD COLUMN is_template   BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE families ADD COLUMN cloned_from   UUID REFERENCES families(id);
ALTER TABLE families ADD COLUMN max_members   INT;  -- override plan default
```

### Bảng mới `family_members`

Thay thế role global (`profiles.role`) bằng role scoped theo từng gia phả:

```sql
CREATE TABLE family_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'member')),
  joined_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  invited_by  UUID REFERENCES profiles(id),
  UNIQUE (family_id, user_id)
);
```

### Bảng mới `system_settings`

Admin cấu hình giới hạn động, không cần deploy lại:

```sql
CREATE TABLE system_settings (
  key    TEXT PRIMARY KEY,
  value  JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed defaults
INSERT INTO system_settings VALUES
  ('free_plan_max_families',       '{"count": 2}'),
  ('pro_plan_max_families',        '{"count": 5}'),
  ('enterprise_plan_max_families', '{"count": null}');  -- null = unlimited
```

### Ma trận phân quyền theo gia phả

| Action | Owner | Admin | Editor | Member |
|---|:---:|:---:|:---:|:---:|
| Archive / Xóa gia phả | ✅ | ❌ | ❌ | ❌ |
| Transfer ownership | ✅ | ❌ | ❌ | ❌ |
| Mời / kick thành viên | ✅ | ✅ | ❌ | ❌ |
| Sửa thông tin gia phả | ✅ | ✅ | ❌ | ❌ |
| Thêm / sửa nhân vật | ✅ | ✅ | ✅ | ❌ |
| Xem toàn bộ | ✅ | ✅ | ✅ | ✅ |

### Giới hạn số gia phả

1. Đọc từ `system_settings` theo plan của user
2. Default: Free=2, Pro=5, Enterprise=không giới hạn
3. System Admin có thể override per-user qua trang `/admin`

---

## Phần 3 — Onboarding Wizard & Community Discovery

### Onboarding Wizard (`/families/new`)

Wizard 4 bước, có progress bar, nút Back/Next. Thoát giữa chừng → lưu draft, tiếp tục sau.

**Bước 1 — Loại gia phả**
- Lựa chọn nhanh: Họ nội / Họ ngoại / Họ vợ/chồng / Tùy chỉnh
- Gợi ý tên tự động dựa trên lựa chọn

**Bước 2 — Thông tin cơ bản**
- Tên gia phả (có thể sửa tên gợi ý)
- Slug URL (tự sinh từ tên, có thể sửa, kiểm tra unique realtime)
- Mô tả ngắn, địa phương gốc

**Bước 3 — Người sáng lập (Thủy tổ)**
- Tên, năm sinh/mất, giới tính
- Có thể bỏ qua → thêm sau trong dashboard

**Bước 4 — Mời thành viên**
- Nhập email để mời (nhiều email)
- Hoặc copy link mời có token
- Có thể bỏ qua → vào dashboard ngay

**Trigger:** Sau đăng ký lần đầu, nếu user chưa có gia phả nào → redirect bắt buộc đến `/families/new`.

### Community Discovery (`/families/community`)

Trang tìm kiếm gia phả cộng đồng do System Admin tạo (`is_template = true`):

- Filter theo: Họ (surname), Tỉnh/Thành, số thành viên
- Mỗi card hiển thị: Tên, mô tả, số thành viên, số đời
- 3 action per card:
  - **Xem** → public view read-only (không cần đăng nhập)
  - **Xin gia nhập** → gửi request, owner/admin duyệt → thành member
  - **Clone về** → tạo bản sao vào tài khoản, field `cloned_from` ghi nguồn gốc

---

## Phần 4 — Archive/Xóa & Admin Settings

### Vòng đời gia phả

```
active
  └─→ archived        (owner chủ động, ẩn khỏi dashboard)
        └─→ deleted    (owner yêu cầu xóa, soft delete)
              └─→ purged  (job tự động sau 30 ngày, xóa hẳn DB)

Khôi phục: archived → active (bất kỳ lúc nào)
           deleted  → active (trong vòng 30 ngày kể từ deleted_at)
```

### UI Archive/Xóa (`/f/[slug]/settings/delete`)

Chỉ Owner mới thấy trang này.

- **Archive:** Gia phả ẩn khỏi dashboard, dữ liệu giữ nguyên, khôi phục được bất kỳ lúc nào. Nút disabled nếu còn >1 thành viên active.
- **Xóa vĩnh viễn:** Chỉ hiển thị sau khi đã archive. Yêu cầu gõ lại tên gia phả để confirm. Email thông báo gửi đến tất cả thành viên.
- **Xuất dữ liệu:** Nút "Xuất GEDCOM" luôn hiển thị ở đầu trang trước khi archive/xóa.

### Cron job `purge-deleted-families`

Chạy hàng ngày, xóa cứng các gia phả có `deleted_at < now() - interval '30 days'`.

### Admin Settings (`/admin/system-settings`)

**Tab "Giới hạn gia phả":**
- Input cấu hình số gia phả tối đa theo từng plan
- Lưu vào `system_settings`, có hiệu lực ngay không cần restart

**Tab "Gia phả cộng đồng":**
- Danh sách gia phả template (`is_template = true`)
- Nút tạo mới → dùng lại wizard `/families/new` với flag `is_template`
- Sửa/ẩn/xóa từng gia phả mẫu

---

## Thứ tự triển khai đề xuất

1. **DB migrations** — `families` (thêm cột), `family_members`, `system_settings`, RLS policies
2. **Routing refactor** — `/f/[slug]/*` layout, redirect backward compat
3. **My Families page** — `/families` với 3 tab
4. **Onboarding Wizard** — `/families/new` 4 bước
5. **Family-scoped auth** — middleware đọc `family_members` thay vì `profiles.role`
6. **Archive/Delete UI** — `/f/[slug]/settings/delete`
7. **Community Discovery** — `/families/community` + clone/join flow
8. **Admin Settings** — `/admin/system-settings` tabs mới
9. **Cron purge job** — `app/api/cron/purge-families`
