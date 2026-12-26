# Rà soát dự án — 2026-12-26

Phạm vi: toàn bộ mã nguồn, issue, PR và nhánh. Kiểm tra bằng bản build production chạy với PostgreSQL và Redis thật trên máy thử. **Chưa** kiểm tra hay thay đổi gì trên production.

## Kết luận

Kiểm thử cũ đều xanh nhưng ứng dụng hỏng nhiều chỗ, vì test giả lập cả database lẫn API. Lỗi nặng nhất là lộ dữ liệu giữa các dòng họ và giả mạo được đăng nhập. Các lỗi dưới đây đã sửa trong 2.10.0 và cần triển khai sớm.

## Lỗi đã sửa

### Bảo mật

| Lỗi | Hậu quả |
|---|---|
| API tin header `x-user-*` do trình duyệt gửi | Giả làm bất kỳ người dùng nào |
| Nhiều API không giới hạn theo dòng họ | Đọc, sửa dữ liệu dòng họ khác |
| `/api/v1/admin/api-keys` không kiểm tra đăng nhập | Ai cũng tạo được API key |
| Link chia sẻ dùng một mã chung cho cả hệ thống | Lộ thành viên mọi dòng họ |
| Tham số `?family=` vượt qua bước đăng nhập | Mở trang riêng tư không cần đăng nhập |
| Mật khẩu production nằm trong tài liệu | Đã xóa khỏi bản hiện tại, **còn trong lịch sử git** |

### Mất dữ liệu

| Lỗi | Hậu quả |
|---|---|
| Container chạy `db push --accept-data-loss` mỗi lần khởi động | Xóa cột do migration SQL thêm |
| Phục hồi JSON xóa thành viên của mọi dòng họ, không có giao dịch | Mất sạch nếu file lỗi |
| File phục hồi ghi vào cột không tồn tại | Phục hồi luôn thất bại |

### Chức năng không chạy

- Trang gọi API không kèm token nên báo lỗi 401.
- Chủ dòng họ bị từ chối ở các thao tác của chính mình.
- Lập dòng họ lỗi; thủy tổ và email mời nhập trong trình hướng dẫn bị bỏ qua, không báo gì.
- Lời mời không tạo được; người nhận lời không được thêm vào dòng họ.
- Không thêm, sửa, xóa được sự kiện tùy chỉnh.
- Không tạo được người dùng từ trang quản trị; tùy chọn cá nhân không lưu.
- Trang chi tiết sự kiện và người dùng bị sập vì kiểu ngày tháng.
- Lịch nhắc giỗ dùng bảng không tồn tại.
- Danh sách thành viên và sự kiện không cập nhật sau khi sửa.

### Giao diện

Bản đồ mất hình ghim và cao 0px, trang quản trị bị bóp hẹp, tràn ngang trên điện thoại, nút không có tên cho trình đọc màn hình, thiếu chuỗi dịch, so sánh tử vi bắt gõ mã ID.

## Kiểm chứng

- Quét 54 trang ở khổ 390px (quản trị và thành viên), 14 trang quản trị ở 1280px và các trang khách: không lỗi 5xx, không lỗi console, không tràn ngang.
- Chạy thật trên trình duyệt: thêm thành viên, mời và nhận lời, lập dòng họ, thêm sự kiện, tạo người dùng, xuất rồi phục hồi (19 người, 25 quan hệ, dữ liệu trước và sau giống nhau).
- Dùng tài khoản dòng họ A gọi API vào dữ liệu dòng họ B: không đọc hay ghi được. Vài API trả 500 thay vì 404.

- Nâng cấp thử: database dựng từ schema cũ, chạy migration 2 lần rồi `db push`. Không lỗi, không mất dữ liệu, sự kiện cũ được gán đúng dòng họ.

Đợt hai cùng ngày, `pnpm verify` đạt toàn bộ: unit test, test trên PostgreSQL thật, build, bộ Playwright. Bản Docker Node 22 đã chạy thử với cài mới, nâng cấp từ schema cũ, cron, tải ảnh lên MinIO, sao lưu và phục hồi.

**Chưa kiểm tra:** gửi thật qua Resend, Telegram, Zalo, Firebase; OCR và AI chat với dịch vụ thật; volume MinIO cũ với image mới; nâng cấp trên bản sao database production.

## Issue, PR và nhánh

Không còn issue hay PR mở. PR #2 và #3 chưa merge nhưng bị bot đóng vì quá hạn ngày 2026-12-05; bot nay chỉ gắn nhãn, không tự đóng.

| Nhánh | Xử lý |
|---|---|
| `fix/ui-navigation-and-woodpecker-ci` (PR #2) | Đã gộp |
| `fix/security-batch-update-family-scope` (PR #3) | Đã gộp |
| `fix/product-ux-production-polish` | Đã gộp |
| `worktree-ui-nav-profile-filters` | Chưa gộp: quá cũ (chậm 112 commit). Ý tưởng chọn vợ/chồng trong form thành viên đưa vào lộ trình |

GitHub Actions không nhận được máy chạy (`runner_id=0`), CodeQL đang tắt. Theo yêu cầu, dự án không dùng Woodpecker nữa: mọi kiểm thử chạy trên máy bằng `pnpm verify`.
