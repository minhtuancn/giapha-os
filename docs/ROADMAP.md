# Lộ trình Gia Phả OS

Cập nhật 2026-12-28, sau [đợt rà soát 2.10.0](reports/2026-12-26-project-audit.md). Tính năng đã phát hành xem [CHANGELOG](../CHANGELOG.md).

Mỗi giai đoạn có một mục tiêu. Đạt điều kiện hoàn thành rồi mới sang giai đoạn sau.

## Giai đoạn 0 — Ổn định và cô lập dữ liệu ✅

Đã xong trong 2.10.0, đã triển khai ngày 2026-12-27.

## Giai đoạn 1 — Đưa 2.10.0 lên production

**Mục tiêu:** người dùng thật dùng bản đã sửa, không mất dữ liệu.

- [x] Mật khẩu PostgreSQL đã thay mới. Mật khẩu quản trị: chủ dự án quyết định giữ nguyên (2026-12-28)
- [ ] Thu hồi token GitHub trong `origin` đã lộ
- [x] Kiểm thử chạy ngay trên máy bằng `pnpm verify`, không dùng Woodpecker
- [x] Dựng thử cả cụm Docker: cài mới, nâng cấp từ database cũ (dữ liệu mẫu), sao lưu và phục hồi
- [x] Thay image MinIO đã bị gỡ khỏi Docker Hub
- [x] Lưu image MinIO cũ, thử với bản sao volume: không còn áp dụng, vì volume và image cũ không còn trên máy chủ
- [x] Thử nâng cấp trên bản sao database production ngày 18/08: đủ 57 thành viên, đăng nhập và các trang chính hoạt động
- [ ] Xác nhận còn bản sao lưu nào mới hơn ngày 18/08 hay không
- [x] Dựng lại dịch vụ trên Coolify ngày 2026-12-27, dữ liệu từ bản sao lưu 18/08
- [x] Cập nhật lên bản mới ngày 2026-12-27 (vá lỗ hổng thanh toán, gói Pro, cài lên điện thoại), dữ liệu nguyên vẹn
- [x] Sao lưu tự động hằng ngày, đã phục hồi thử
- [x] Script phục hồi cho bản sao lưu trên Coolify, đã diễn tập với chính file compose production
- [x] Chép bản sao lưu sang RustFS LXC142 mỗi giờ từ ngày 2026-12-28, đã đối chiếu từng tệp với bản gốc
- [x] Khóa `giapha-backup` và nơi lưu (RAID của node100): chủ dự án quyết định giữ nguyên (2026-12-28)
- [ ] Đăng ký lại webhook Telegram
- [x] Chọn một nơi chạy production: Coolify trên `10.20.10.100`
- [x] Tắt bản PM2 trên `10.20.10.103`: máy này không còn trả lời và không có trong danh sách máy ảo

**Hoàn thành khi:** health check xanh 7 ngày, không có lỗi 5xx mới, đã phục hồi thử thành công.

## Giai đoạn 2 — Thông báo đúng người

**Mục tiêu:** mỗi dòng họ chỉ nhận nhắc nhở của mình. Phần mã đã xong; còn thử với dịch vụ thật.

- [x] Chuyển `notification_settings` từ dùng chung sang theo dòng họ
- [x] Email nhắc giỗ chỉ gồm sự kiện của dòng họ người nhận
- [x] Chuyển Firebase sang HTTP v1 (API cũ đã ngừng)
- [x] Tự gửi email lời mời, thay vì chép link
- [ ] Thử thật: Resend, Telegram, Zalo, Firebase

**Hoàn thành khi:** hai dòng họ trên cùng máy chủ nhận đúng nhắc nhở của mình, có test tự động.

## Giai đoạn 3 — Lưới an toàn khi phát triển

**Mục tiêu:** lỗi như đợt này bị chặn trước khi merge.

- [x] Test API chạy với PostgreSQL thật, gồm bộ dò rò rỉ giữa hai dòng họ
- [x] Test trình duyệt cho các luồng chính, chạy trong `pnpm verify`
- [x] Tải dữ liệu không qua `setState` trong `useEffect` (35 chỗ), rồi bật lại quy tắc lint `react-hooks/set-state-in-effect`
- [x] Dọn các file `e2e/` cũ chỉ chụp ảnh mà không kiểm tra gì
- [x] Bật lại CodeQL
- [x] Trả 404 thay vì 500 khi sửa bản ghi không thuộc dòng họ
- [x] Một nguồn schema duy nhất: `docs/schema.sql` sinh từ `schema.prisma`
- [x] Giới hạn tần suất cho API đọc

**Hoàn thành khi:** `pnpm verify` báo lỗi nếu một API quên giới hạn dòng họ.

## Giai đoạn 4 — Hoàn thiện trải nghiệm

**Mục tiêu:** người lớn tuổi tự nhập được gia phả trên điện thoại.

- [x] Chọn vợ/chồng, cha mẹ ngay trong form thêm thành viên
- [x] Đưa chuỗi tiếng Việt viết cứng vào file dịch (đăng nhập, dòng họ, người dùng, phiên, cây, breadcrumb)
- [x] Thống nhất màu nút: teal cho thao tác chính, hổ phách cho lời mời dùng
- [x] Bảng người dùng và lịch sử dạng thẻ trên điện thoại
- [x] Cây gia phả công khai (`/gia-pha-cong-khai`), che thông tin người còn sống
- [x] Sao lưu gồm cả ảnh, chi/nhánh, sự kiện

## Giai đoạn 5 — Giao diện trực quan và chăm sóc mộ phần

**Mục tiêu:** con cháu ở xa thăm được mộ tổ tiên và biết mộ nào cần người đến.

- [x] Trang Mộ phần: đếm ngược Thanh Minh, giỗ sắp tới, mộ hơn một năm chưa được chăm sóc, người đã mất chưa có hồ sơ mộ
- [x] Hồ sơ mộ, khu mộ 3D và bản đồ liên kết với thành viên, sự kiện và trang tưởng nhớ; thắp hương và ghi nhận chăm sóc
- [x] Cây gia phả 3D, lọc theo đời, dâu, rể và lưu thành ảnh
- [x] Trang chủ có số liệu và bảng tin của dòng họ, tự cập nhật
- [x] Menu năm mục: Trang chủ, Cây gia phả, Thành viên, Ngày giỗ và sự kiện, Khác; các trang liên quan thành thẻ của nhau
- [x] Dễ đọc: chữ nhỏ nhất 12px (trừ các ô hẹp), chế độ Chữ to, mẫu thêm thành viên rút gọn
- [x] Kiểm tra trên nhân Chromium, Firefox, Safari; báo khi trình duyệt quá cũ
- [x] Trang tổng quan, trang dòng họ, trang giới thiệu mới; chế độ tối trên mọi trang
- [x] Cảnh 3D tự giảm chất lượng khi máy vẽ dưới khoảng 40 khung hình/giây
- [ ] Đo tốc độ khung hình 3D trên điện thoại thật đời cũ

**Hoàn thành khi:** một người trong họ thử trên điện thoại của mình và tự tìm được đường đến một ngôi mộ.

## Giai đoạn 6 — Danh mục nghĩa trang

**Mục tiêu:** tìm được nghĩa trang gần quê mình mà không phải tự nhập.

- [x] Tìm theo tên hoặc quê quán, dán link Google Maps, Apple Maps, cảnh 3D nghĩa trang liệt sĩ
- [ ] Bổ sung Ninh Bình trước: có đủ nghĩa trang liệt sĩ của các xã Hồng Phong, Quỹ Nhất, Rạng Đông, Nghĩa Sơn, kèm tọa độ và số mộ. Còn thiếu Rạng Đông và Nghĩa Sơn; các nghĩa trang liệt sĩ đã có ở Hồng Phong và Quỹ Nhất chưa có tọa độ. Đã có tọa độ của năm nghĩa trang nhân dân ở Hồng Phong
- [ ] Người dùng đề nghị bổ sung hoặc sửa một nghĩa trang trong danh mục, quản trị duyệt

## Giai đoạn 7 — Trợ lý AI và MCP

Đã xong (`lib/assistant/`, `app/api/mcp/`). Chưa làm: ứng dụng AI đề nghị thay đổi qua MCP, và đăng nhập OAuth cho ứng dụng không nhận khóa.

**Mục tiêu:** nói hoặc dán văn bản, trợ lý điền sẵn, người dùng xem lại rồi mới lưu.

1. **Bộ công cụ chung**: tìm người, tìm nghĩa trang và địa chỉ, đề nghị thêm người, quan hệ, mộ. Công cụ chạy bằng quyền của người đang dùng, mọi thay đổi đều phải bấm xác nhận.
2. **Trợ lý trong ứng dụng**: lưu các cuộc trò chuyện để mở lại và xóa được, gợi ý câu hỏi và việc còn thiếu (chưa có năm sinh, chưa nối cha mẹ, mộ chưa có tọa độ).
3. **Chọn mô hình theo thứ tự**: máy chủ AI riêng, mô hình miễn phí, rồi khóa riêng của dòng họ (OpenAI, Anthropic, OpenRouter, proxy tương thích OpenAI). Dữ liệu người còn sống không gửi sang mô hình miễn phí bên ngoài, vì nhiều nơi dùng nội dung để huấn luyện.
4. **Hạn mức theo gói**: đếm lượt theo tháng cho từng dòng họ, quản trị đặt mức cho từng gói; dùng khóa riêng thì không tính.
5. **Máy chủ MCP** (`/api/mcp`): cùng bộ công cụ cho ứng dụng AI bên ngoài, mỗi ứng dụng một khóa do quản trị dòng họ tạo, thu hồi được, chỉ đọc, giữ kín người còn sống trừ khi được cho phép.

Dữ liệu Google Maps không được chép hàng loạt vào danh mục theo điều khoản của Google; tọa độ lấy từ từng link người dùng dán, diện tích đo bằng cách vẽ ranh giới trên ảnh vệ tinh.

## Giai đoạn 8 — Cùng viếng mộ trực tuyến

- [x] Người trong họ đang ở khu mộ 3D hiện thành nhân vật đi lại, có tên, thấy nhau thắp hương. Chỉ trong cùng dòng họ, mỗi người tự bật hoặc tắt.
- [x] Lượt viếng gần đây và người đang thăm, ngay cạnh khu mộ 3D.
- [x] Lượt viếng trên trang Bản đồ: lượt gần đây, mộ đang có hương, số người đang viếng ở từng nghĩa trang.
- [x] Bản đồ chung cả nước chỉ hiện số lượt theo tỉnh, không hiện tên người hay vị trí thật của họ.

## Sau đó

Chỉ bắt đầu khi xong giai đoạn 3.

- [x] AI viết nháp tiểu sử (còn thử với khóa AI thật)
- [x] Ứng dụng di động: cài bản web lên màn hình chính (Android, iPhone), có trang ngoại tuyến
- [ ] Đưa lên App Store và Google Play: cần tài khoản nhà phát triển; `apps/mobile` hiện chỉ là mẫu thử với dữ liệu giả
- [x] Thanh toán gói Pro qua VNPay: mã đã xong; còn cần tài khoản merchant VNPay và thử trên sandbox
