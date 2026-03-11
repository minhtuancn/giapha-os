# Lộ trình phát triển — Gia Phả OS

> Cập nhật lần cuối: 2026-03-11

## Tầm nhìn sản phẩm

Gia Phả OS là nền tảng quản lý gia phả Việt Nam hiện đại — kết hợp trực quan hóa cây gia đình, tính toán danh xưng họ hàng chính xác, quản lý mộ phần, và tích hợp bot AI. Mục tiêu: trở thành công cụ số 1 để các dòng họ Việt Nam lưu trữ và phát huy gia phả cho thế hệ sau.

---

## ✅ v1.7.0 — Hoàn thiện cốt lõi *(Hiện tại)*

**Trạng thái:** Release Candidate | **Target:** 2026-03-15

### Đã hoàn thành
- [x] Nhập ngày âm lịch cho ngày sinh/ngày mất (#13)
- [x] Trang tra cứu danh xưng công khai, không cần đăng nhập (#31)
- [x] Liên kết tài khoản người dùng với thành viên gia phả (#21)
- [x] Export nhánh/toàn bộ gia phả dạng JSON (#14)
- [x] Nhãn thế hệ "Đời X" trên sơ đồ cây (#25)
- [x] Auto xoay dọc tên cho thế hệ sâu (#30)
- [x] Nhóm gia đình theo vợ/chồng trong danh sách (#19)
- [x] Diễn giải quan hệ bằng câu tự nhiên (#2)
- [x] Bộ lọc cây (ẩn nam/nữ/dâu rể) (#12)
- [x] Sắp xếp mặc định theo thế hệ (#3)
- [x] Auto-fill đời (generation) khi thêm con (#11)
- [x] Security hardening: 15+ lỗ hổng đã vá
- [x] Content-Security-Policy header
- [x] Tối ưu hiệu năng BFS, generation labels, family grouping

### Còn lại trước release
- [ ] Fix 5 test failures (DB mock + Email i18n)
- [ ] Cấu hình `ZALO_OA_SECRET` trên Vercel production

---

## 🔧 v1.8.0 — Cải thiện kỹ thuật *(Q2 2026)*

**Chủ đề:** Giảm nợ kỹ thuật + Nâng chất lượng developer experience

### Ưu tiên cao
- [ ] **Consolidate mirror** — Gộp `components/` và `apps/web/components/` thành một nguồn duy nhất
- [ ] **Fix ESLint** — Giải quyết 275 lỗi pre-existing (ưu tiên `no-explicit-any`)
- [ ] **Test coverage** — Đạt ngưỡng 80% (hiện tại ~70%)
- [ ] **OpenAPI/Swagger docs** — Tự động generate từ route handlers

### Ưu tiên trung bình
- [ ] **Error boundary** — Graceful fallback khi component crash
- [ ] **Pagination API** — Cursor-based thay offset cho dataset lớn
- [ ] **Audit log** — Ghi lại các thao tác thêm/sửa/xóa quan trọng

---

## 🌟 v1.9.0 — Tính năng người dùng *(Q3 2026)*

**Chủ đề:** Trải nghiệm người dùng & Dữ liệu phong phú hơn

### Tính năng mới
- [ ] **Upload ảnh hàng loạt** — Gán ảnh cho nhiều thành viên cùng lúc
- [ ] **Timeline sự kiện** — Dòng thời gian tổng hợp cho cả gia tộc
- [ ] **In gia phả** — Export PDF với layout gia phả truyền thống
- [ ] **Import JSON** — Nhập lại dữ liệu đã export (round-trip)
- [ ] **Huy hiệu chi/nhánh** — Màu sắc và biểu tượng phân biệt các chi

### Cải thiện UX
- [ ] **Drag & drop** — Kéo thả để sắp xếp thứ tự con cái
- [ ] **Tìm kiếm nâng cao** — Lọc theo năm sinh, thế hệ, chi, tình trạng
- [ ] **Dark mode** — Giao diện tối

---

## 🚀 v2.0.0 — Đa gia tộc & Cộng đồng *(Q4 2026)*

**Chủ đề:** Multi-tenant + Platform

### Kiến trúc mới
- [ ] **Multi-tenant** — Mỗi dòng họ có database/subdomain riêng
- [ ] **Marketplace template** — Thư viện mẫu gia phả theo vùng miền
- [ ] **Federation** — Kết nối các gia phả có quan hệ họ hàng xa

### Tính năng cộng đồng
- [ ] **Xác minh chéo** — Thành viên xác nhận thông tin của nhau
- [ ] **Bình luận & Câu chuyện** — Gắn câu chuyện, ký ức vào từng thành viên
- [ ] **Mobile App** — iOS/Android native (hiện `apps/mobile` là placeholder)

### Tích hợp mở rộng
- [ ] **Zalo Mini App** — Tra cứu gia phả trong Zalo
- [ ] **AI nhận diện ảnh** — Tự động tag thành viên trong ảnh gia đình

---

## 📐 Nguyên tắc phát triển

1. **Mobile-first** — Mọi tính năng phải dùng được trên điện thoại
2. **Offline-ready** — Xem gia phả không cần mạng (PWA cache)
3. **Vietnamese-first** — Âm lịch, danh xưng họ hàng, font chữ Nôm là ưu tiên
4. **Privacy by default** — Dữ liệu nhạy cảm ẩn theo mặc định
5. **Zero downtime** — Migration không làm gián đoạn người dùng

---

## 📊 KPIs theo dõi

| Chỉ số | Hiện tại | Mục tiêu v1.7 | Mục tiêu v2.0 |
|--------|----------|--------------|--------------|
| Test pass rate | 98% (233/238) | 100% | 100% |
| Test coverage | ~70% | 75% | 85% |
| Lighthouse score | — | >90 | >95 |
| API response P95 | — | <500ms | <200ms |
| ESLint errors | 275 | 200 | 0 |
