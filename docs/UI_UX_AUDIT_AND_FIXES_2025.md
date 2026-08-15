# Báo Cáo Kiểm Tra & Sửa Lỗi Giao Diện — Gia Phả OS

**Ngày:** 2025-08-15
**Phạm vi:** Khảo sát thực tế mã nguồn + chạy ứng dụng, phát hiện và sửa các lỗi giao diện,
cải thiện trải nghiệm mobile, quy trình thêm thành viên/quan hệ, và xuất PDF sơ đồ gia phả.

---

## 1. Tóm tắt kết quả

| Hạng mục | Trước | Sau |
|---|---|---|
| Lỗi compile (TypeScript) | 0 (nhưng lỗi runtime/UX nhiều) | 0 |
| Lint | — | 0 lỗi, 0 warning (trên các file đã sửa) |
| Thêm thành viên có ảnh đại diện | **Luôn lỗi 401 → mất toàn bộ thông tin vừa nhập** | Hoạt động |
| Thêm nhanh nhiều con / tạo vợ chồng mới | **405 Method Not Allowed (đường dẫn API không tồn tại)** | Hoạt động |
| Nhãn hướng quan hệ (bố/mẹ, con, cha dượng...) | **Đảo ngược → tạo quan hệ sai chiều** | Đúng |
| "Thêm con" từ trang thành viên | **Tạo người nhưng KHÔNG liên kết với bố/mẹ** | Tự động tạo quan hệ cha-con |
| Số điện thoại / nghề nghiệp / nơi ở (admin) | Nhập xong biến mất | Lưu được |
| Năm bắt đầu/kết thúc hôn nhân | Bị bỏ khi tạo | Lưu được |
| Xuất PNG/PDF sơ đồ | **Xuất ra ảnh trống (toàn bộ thẻ người bị ẩn)** | Đầy đủ |
| PDF tên tiếng Việt (có dấu) | **Lỗi ký tự (ệ→Å, ỗ→...) + mất nét nối └├│** | Nhúng font Be Vietnam Pro + DejaVu |
| "PDF" từ nút Xuất | Chỉ mở hộp thoại in trình duyệt | Tạo file PDF thật, ghép nhiều trang A4 |
| Thống kê "Số thế hệ" trên dashboard | **Luôn = 0** | Đúng |
| Chạy dev | **Overlay react-scan/react-grab hiện đầy màn hình** | Sạch |
| Pan/zoom cây phả hệ trên mobile | Không có (chỉ chuột) | Kéo + chụm 2 ngón (pinch) |
| Chiều cao khung cây | Sụp đổ, không cuộn dọc, toolbar trôi khỏi màn hình | Chiều cao cố định + toolbar dính |
| Chuyển chế độ xem trên /f/[slug]/tree | **Không có nút chuyển — bị khóa 1 chế độ** | Có ViewToggle |
| Âm lịch chỉ nhập ngày/tháng | Không hiển thị | Hiển thị ngày âm lịch đã lưu |

---

## 2. Các lỗi đã SỬA (kèm file)

### 2.1 Luồng thêm thành viên & quan hệ (quan trọng nhất với người dùng)

1. **Upload ảnh đại diện luôn 401** — `components/MemberForm.tsx` dùng `fetch` thô
   (không kèm `Authorization`), trong khi mọi nơi khác dùng `apiClient` (tự gắn token).
   → Đổi sang `apiClient.post("/api/v1/upload/avatar", formData)`.
   *(Trước đây: chọn ảnh = hỏng toàn bộ việc thêm/sửa thành viên.)*

2. **"Thêm nhanh nhiều con" & "tạo vợ/chồng mới" gọi `POST /api/v1/persons/create`**
   — đường dẫn không tồn tại trong Next.js API (rơi vào route `[id]` → 405).
   → `components/RelationshipManager.tsx`: chuyển sang `POST /api/v1/persons` (route đã có).

3. **Nhãn hướng quan hệ bị đảo ngược ở cả 3 ngôn ngữ** — `messages/{vi,en,zh}.json`
   (`dashboardWorkflow.relationships.direction`): chọn "Người này là con của..." thực chất
   tạo NGƯỜI ĐÓ thành BỐ/MẸ. → Hoán đổi giá trị parent/child, stepParent/stepChild,
   godparent/godchild cho khớp với logic tạo quan hệ.

4. **"Thêm con" không liên kết con với bố/mẹ** — `app/dashboard/members/new/page.tsx`
   chỉ truyền `generation`, không tạo quan hệ. → Thêm prop `parentId` vào `MemberForm`;
   sau khi tạo người, tự động `POST /api/v1/relationships` (biological_child).

5. **SĐT/nghề nghiệp/nơi ở (admin) bị bỏ** — `app/api/v1/persons/[id]/details/route.ts`
   thiếu `phone_number`, `occupation`, `current_residence` trong `ALLOWED_DETAIL_FIELDS`
   (cột có trong DB). → Bổ sung.

6. **Năm bắt đầu/kết thúc hôn nhân bị bỏ khi tạo** — `app/api/v1/relationships/route.ts`
   POST không nhận `marriage_start_year`/`marriage_end_year`. → Bổ sung.

7. **Lỗi thêm quan hệ không hiện** — `components/RelationshipManager.tsx`: hộp lỗi bị ẩn
   trong lúc form mở. → Hiển thị cả khi đang mở form (trừ form vợ/chồng đã có hộp lỗi riêng).

8. **"Thành viên vừa thêm gần đây" hiển thị người CŨ NHẤT** — tham số `order` bị API bỏ qua;
   → dùng `order_by=created_at&order_direction=desc`.

9. **Một quan hệ "mồ côi" làm sập toàn bộ khối Gia đình** — `app/api/v1/persons/[id]/relationships/route.ts`
   trả `targetPerson: null`. → Lọc bỏ các dòng thiếu người; đồng thời sửa `.eq("type","spouse")`
   thành `.in("type", ["marriage","spouse"])` để nhận diện con dâu/con rể (app chỉ tạo type "marriage").

10. **Ngày âm lịch nhập tay bị mất/hiện "Chưa rõ"** — cho phép lưu `lunar_*_year`,
    `lunar_*_is_leap_month` ở `app/api/v1/persons/route.ts` và `[id]/route.ts`;
    `components/MemberDetailContent.tsx` hiển thị ngày âm lịch đã lưu khi không có ngày dương
    (helper mới `formatStoredLunarDate` trong `utils/dateHelpers.ts`).
11. **Form thiếu năm âm lịch & tháng nhuận** — `components/MemberForm.tsx` chỉ thu thập
    ngày/tháng âm. → Thêm ô `Năm âm` + checkbox `Tháng nhuận` cho cả ngày sinh và ngày mất
    (ngày giỗ), kiểm tra ngày âm ≤ 30, tháng âm ≤ 12 (tháng âm chỉ có 29/30 ngày).
12. **Tên chỉ có khoảng trắng vẫn lưu được** — form kiểm tra tên rỗng nhưng bỏ qua chuỗi
    khoảng trắng; server chỉ kiểm tra `!full_name` ("   " là truthy) rồi trim thành "".
    → Chặn ở `handleSubmit` (khóa `fullNameRequired`, gửi `full_name.trim()`) và ở
    `app/api/v1/persons/route.ts` (từ chối tên chỉ có khoảng trắng).
13. **Thanh Lưu/Hủy mobile đè lên nội dung** — `components/MemberForm.tsx`: `fixed bottom-0`
    nổi lên trên modal/trang, che các trường cuối. → Đổi sang `sticky bottom-0` (vẫn nằm trong
    luồng bố cục, không che nội dung).

### 2.2 Xuất PDF / ảnh sơ đồ

11. **Xuất PNG/PDF ra ảnh TRỐNG** — `app/globals.css`: `.exporting button { display:none }`
    ẩn mọi thẻ người (mỗi thẻ là một `<button>`). → Chỉ ẩn phần tử có `.export-hide` /
    `.no-export`; đánh dấu nút thu gọn/mở rộng bằng `.export-hide` (`FamilyNodeCard.tsx`).

12. **PDF tiếng Việt vỡ chữ** — jsPDF font chuẩn (helvetica/courier) không có dấu tiếng Việt
    và ký tự nối └├│. → Thêm font **Be Vietnam Pro** (đẹp, đủ dấu) + **DejaVu Sans Mono**
    (có ký tự nối) vào `public/fonts/`; helper mới `lib/export/pdfFonts.ts` (server)
    và `registerVietnameseFonts` (client trong `FamilyBookExport.tsx`).
    Áp dụng cho: `app/api/v1/export/traditional/route.ts`, `components/FamilyBookExport.tsx`.
    *(Đã kiểm chứng: PDF 113KB có FontFile2 nhúng.)*

13. **Nút "PDF" chỉ mở hộp thoại in** — `components/ExportButton.tsx`: thay bằng quy trình
    thật: chụp cây phả hệ → PNG độ phân giải cao (tự động giảm pixelRatio nếu cây quá lớn,
    tránh vượt giới hạn canvas) → ghép trang A4 ngang (poster nhiều trang) có số trang + ngày.

14. **Thống kê "Infinity" trong PDF sổ gia phả** — `FamilyBookExport.tsx`: khi chưa ai có
    năm sinh, `Math.min(...[]) = Infinity`. → Hiển thị "—".
15. **Xuất PNG/PDF/SVG bị "tẩy trắng" khi bật dark mode** — `components/ExportButton.tsx`
    chụp DOM vẫn giữ class `dark` (chữ sáng trên nền be) → Trong lúc chụp, tạm gỡ class
    `dark` khỏi `<html>` rồi khôi phục trong `finally` (cả PNG/PDF lẫn SVG).
16. **Dòng cây phả hệ PDF truyền thống bị cắt lề phải** (nhánh sâu + tên dài) —
    `app/api/v1/export/traditional/route.ts`: tự động thu nhỏ font mono (9pt → tối thiểu 6pt)
    theo độ dài dòng dài nhất để vừa khổ giấy, giữ nguyên căn chỉnh nét nối.

### 2.3 Mobile & trải nghiệm cây phả hệ

15. **Pan/zoom trên mobile không hoạt động** — `hooks/usePanZoom.ts` chỉ có sự kiện chuột.
    → Viết lại: kéo 1 ngón (pan qua scrollLeft/Top), chụm 2 ngón (pinch zoom 0.3–2x),
    chặn click giả sau khi kéo; `touch-action: none` trên khung cây.

16. **Chiều cao khung cây sụp đổ** (không cuộn dọc, thanh công cụ trôi) —
    `components/DashboardViews.tsx`: khung cây nhận `h-[calc(100dvh-11rem)] min-h-[420px]`;
    thanh công cụ chuyển `sticky top-0` kèm nền mờ. `MindmapTree`: đổi sang `overflow-auto`.

17. **Bubble map (chế độ bong bóng) không kéo được, không chạm được, bấm vào người không mở hồ sơ** —
    `components/BubbleMapTree.tsx`: bỏ filter zoom chỉ cho wheel/dblclick (trả về kéo chuột +
    pinch mặc định), thêm `click → mở hồ sơ`, ResizeObserver cập nhật viewBox, chiều cao co giãn.

18. **Không chuyển được chế độ xem trên /f/[slug]/tree** — thêm `<ViewToggle />`
    vào `app/f/[slug]/tree/DashboardTreeClient.tsx`.

19. **Tràn ngang header trang danh sách** — `app/dashboard/members/page.tsx`: `flex-wrap`.

20. **Toolbar không bọc xuống dòng** — `components/BaseToolbar.tsx`: bỏ `w-max` (giữ `max-w-full`).

21. **Highlight cây bị "kẹt mờ"** — `components/FamilyTree.tsx`: xóa `highlightedPath`
    khi đổi root/bộ lọc (nút bị gỡ khỏi DOM không phát mouseleave).

22. **Escape không đóng được modal tạo thành viên** — `MemberDetailModal.tsx`:
    Escape đóng cả chế độ tạo (`setShowCreateMember(false)`).

23. **Trang chủ dashboard: "Số thế hệ" luôn = 0** — `app/dashboard/page.tsx` thiếu `generation`
    trong câu select. → Bổ sung; đồng thời chống crash khi sự kiện có type lạ.

24. **Overlay react-scan / react-grab hiện trên giao diện khi chạy dev** —
    `app/layout.tsx`: gỡ 2 script debug từ unpkg (đây chính là "nhiều thứ lạ hiện trên giao diện").

25. **Menu cho khách trên mobile không có** — `components/TopNav.tsx`: thêm overflow menu
    (Giới thiệu / Đăng nhập / ngôn ngữ) cho người dùng chưa đăng nhập dưới màn hình md.

26. **i18n thẻ người** — `components/PersonCard.tsx`: "Đã mất / Rể / Dâu / Con trưởng / Đời thứ N"
    chuyển sang khóa `personCard.*` (vi/en/zh); sửa `<h3>` trong `<button>` → `span role="heading"`.

27. **Accessibility** — thêm `aria-label` cho nút zoom trong `TreeToolbar.tsx`.
28. **i18n màn hình chi tiết thành viên** — `components/MemberDetailContent.tsx` (modal hồ sơ,
    màn hình được xem nhiều nhất) còn ~30 chuỗi tiếng Việt cứng ("Sinh", "Mất", "Ghi chú",
    "Hồ sơ mở rộng", "Thông tin liên hệ", "Chưa cập nhật"…). → Chuyển toàn bộ sang khóa
    `memberDetail.*` (mới, vi/en/zh) + tái sử dụng `members.*` và `personCard.*`.
29. **Bộ chọn người giới hạn 20 người, không tải thêm** — `components/PersonSelector.tsx`
    cắt cứng `.slice(0, 20)`. → Thêm nút "Tải thêm" (+20 mỗi lần, hiện số còn lại),
    đặt lại khi tìm kiếm.

---

## 3. Đề xuất tiếp theo (chưa làm trong đợt này)

1. **Màn hình thêm quan hệ theo luồng trực quan hơn**: chọn 2 người trên cây rồi bấm
   "nối quan hệ" thay vì dropdown dài (hiện đã có `RelationshipSuggest` — nên tích hợp vào tree).
2. **Xuất PDF đẹp hơn nữa**: thêm trang bìa (tên dòng họ, thống kê, hoa văn) + chế độ
   "khổ lớn treo tường" (1 ảnh PNG toàn cây, không ghép trang) + tùy chọn A4 dọc/ngang.
3. **Đồng bộ i18n toàn bộ màn hình chi tiết thành viên** (`MemberDetailContent.tsx` còn
   ~30 chuỗi tiếng Việt cứng: "Sinh", "Mất", "Ghi chú", "Tôn giáo", "Thông tin liên hệ"…).
4. **Phân trang / tải thêm** trong `PersonSelector` (hiện giới hạn 20 người) và
   `RelationshipManager` (giới hạn 10 "gần đây").
5. ~~Định tuyến quyền hạn theo gia đình cho update/delete~~ — **ĐÃ LÀM**:
   `lib/db/prisma-adapter.ts` giờ scope cả `update`/`delete` theo `family_id`
   khi có header `x-family-id` (kèm 3 test mới trong `__tests__/lib/db/prisma-adapter.test.ts`).
6. **Thêm quan hệ "con dâu/con rể" trực tiếp** (hiện chỉ hiển thị, chưa có nút thêm).
7. **Focus trap + `aria-labelledby`** cho `MemberDetailModal`.
8. **Trang xem công khai** (`/f/[slug]`) kiểm tra lại responsive + xuất PDF.
9. **PWA/service worker**: kiểm tra `/sw.js` để chạy tốt trên điện thoại (thêm vào màn hình chính).
10. **Ảnh đại diện cross-origin khi export** (MinIO thiếu CORS/auth): nếu URL ảnh không cho
    html-to-image tải về, ảnh sẽ thiếu trong PNG/PDF — cần cấu hình CORS trên MinIO.
11. **Đơn giản hóa đường tải SVG** (`ExportButton.tsx` đang đi qua `customFetch` — hoạt
    động nhưng có thể thay bằng `<a download>` trực tiếp).

---

## 4. Cách kiểm chứng

- `npx tsc --noEmit` — 0 lỗi.
- `npx eslint <các file đã sửa>` — 0 lỗi, 0 warning.
- `pnpm dev` → đăng nhập → thêm thành viên kèm ảnh → thêm 2-3 con nhanh → thêm vợ/chồng mới.
- Mở `/f/<slug>/tree` trên điện thoại: kéo cây, chụm 2 ngón để zoom, chuyển 4 chế độ xem.
- Nút Xuất → PDF: kiểm tra tên tiếng Việt có dấu + cây đầy đủ nhiều trang A4.
- `/dashboard`: kiểm tra thẻ "Số thế hệ" hiển thị đúng.

**Lưu ý triển khai:** font PDF nằm ở `public/fonts/*.ttf` — Next.js tự phục vụ tĩnh;
route server đọc từ `process.cwd()/public/fonts` (hoạt động cả dev lẫn Docker standalone).
