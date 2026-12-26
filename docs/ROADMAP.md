# Lộ trình Gia Phả OS

Cập nhật 2026-12-26, sau [đợt rà soát 2.10.0](reports/2026-12-26-project-audit.md). Tính năng đã phát hành xem [CHANGELOG](../CHANGELOG.md).

Mỗi giai đoạn có một mục tiêu. Đạt điều kiện hoàn thành rồi mới sang giai đoạn sau.

## Giai đoạn 0 — Ổn định và cô lập dữ liệu ✅

Đã xong trong 2.10.0, chờ triển khai.

## Giai đoạn 1 — Đưa 2.10.0 lên production

**Mục tiêu:** người dùng thật dùng bản đã sửa, không mất dữ liệu.

- [ ] Đổi mật khẩu quản trị, mật khẩu PostgreSQL và token `origin` đã lộ
- [ ] Thử nâng cấp trên bản sao database production
- [ ] Build Docker image, triển khai theo [OPERATIONS.md](OPERATIONS.md)
- [ ] Phục hồi thử một bản sao lưu
- [ ] Đăng ký lại webhook Telegram
- [ ] Sửa máy chạy GitHub Actions hoặc bỏ hẳn, chỉ dùng Woodpecker

**Hoàn thành khi:** health check xanh 7 ngày, không có lỗi 5xx mới, đã phục hồi thử thành công.

## Giai đoạn 2 — Thông báo đúng người

**Mục tiêu:** mỗi dòng họ chỉ nhận nhắc nhở của mình. Đây là lỗi riêng tư còn lại lớn nhất.

- [ ] Chuyển `notification_settings` từ dùng chung sang theo dòng họ
- [ ] Email nhắc giỗ chỉ gồm sự kiện của dòng họ người nhận
- [ ] Chuyển Firebase sang HTTP v1 (API cũ đã ngừng)
- [ ] Tự gửi email lời mời, thay vì chép link
- [ ] Thử thật: Resend, Telegram, Zalo, Firebase

**Hoàn thành khi:** hai dòng họ trên cùng máy chủ nhận đúng nhắc nhở của mình, có test tự động.

## Giai đoạn 3 — Lưới an toàn khi phát triển

**Mục tiêu:** lỗi như đợt này bị chặn trước khi merge.

- [ ] Test API chạy với PostgreSQL thật, gồm bộ dò rò rỉ giữa hai dòng họ
- [ ] Rút gọn `e2e/` còn các luồng chính, chạy trong CI
- [ ] Bật lại CodeQL
- [ ] Trả 404 thay vì 500 khi sửa bản ghi không thuộc dòng họ
- [ ] Chọn một nguồn schema duy nhất. `docs/schema.sql` không dựng được database mới (còn dùng vai trò Supabase); hiện chỉ `schema.prisma` là đúng
- [ ] Giới hạn tần suất cho API đọc

**Hoàn thành khi:** CI đỏ nếu một API quên giới hạn dòng họ.

## Giai đoạn 4 — Hoàn thiện trải nghiệm

**Mục tiêu:** người lớn tuổi tự nhập được gia phả trên điện thoại.

- [ ] Chọn vợ/chồng, cha mẹ ngay trong form thêm thành viên
- [ ] Đưa chuỗi tiếng Việt viết cứng vào file dịch (đăng nhập, dòng họ, người dùng, phiên, cây, breadcrumb)
- [ ] Thống nhất màu nút: hiện lẫn teal, cam, tím, xanh dương
- [ ] Bảng người dùng và lịch sử dạng thẻ trên điện thoại
- [ ] Cây gia phả công khai (`/gia-pha-cong-khai`) hiện chỉ là trang chờ
- [ ] Sao lưu gồm cả ảnh, chi/nhánh, sự kiện

## Sau đó

Ứng dụng di động, thanh toán gói Pro, AI viết tiểu sử. Chỉ bắt đầu khi xong giai đoạn 3.
