# Gia Tộc Số Design System

Gia Tộc Số dùng ngôn ngữ **Warm stone / amber**: nền đá ấm, chữ có độ tương phản cao và amber làm điểm nhấn cho các thao tác chính. Đây là tài liệu chuẩn hoá giao diện hiện hữu, không phải một đợt rebrand.

## 1. Mục tiêu và nguyên tắc

- Ưu tiên dữ liệu gia phả dễ đọc, có thứ bậc và ít nhiễu thị giác.
- Dùng amber cho hành động chính, trạng thái cần chú ý và điểm định hướng; không dùng như màu nền mặc định cho toàn trang.
- Dùng stone cho nền, bề mặt, viền và chữ trung tính để giữ cảm giác ấm, bền vững.
- Tái sử dụng token và primitive đã có trước khi tạo biến thể mới. Một phần tử chỉ nên có một hành động chính rõ ràng.
- Hỗ trợ light/dark mode với ý nghĩa màu không đổi: thông tin quan trọng vẫn nổi bật và có độ tương phản đủ.

## 2. Màu sắc và bề mặt

| Token | Giá trị | Dùng cho |
| --- | --- | --- |
| `--color-brand-500` | `#d97706` | Hành động chính, focus ring, điểm nhấn |
| `--color-brand-600` | `#b45309` | Hover/pressed của hành động chính |
| `--color-stone-50` | `#fafaf9` | Nền phụ light mode |
| `--color-stone-100` | `#f5f5f4` | Bề mặt phụ, phân tách nhẹ |
| `--color-stone-200` | `#e7e5e4` | Viền light mode |
| `--color-stone-700` | `#44403c` | Viền/chữ phụ dark mode |
| `--color-stone-800` | `#292524` | Card dark mode |
| `--color-stone-900` | `#1c1917` | Nền dark mode, chữ mạnh light mode |
| `--color-danger-600` | `#e11d48` | Xoá/lỗi không thể hoàn tác |

Nền mặc định là trắng ở light mode và stone-900 ở dark mode. Card dùng trắng/stone-800, viền stone-200/stone-700. Không thay thế amber bằng màu ngữ nghĩa khác cho cùng một hành động.

## 3. Chữ và nội dung

- `Inter` (`--font-inter`) là sans-serif mặc định cho điều hướng, form, dữ liệu và nội dung thân.
- `Playfair Display` (`--font-playfair`) chỉ dùng có chủ đích cho tiêu đề trang, danh xưng hoặc vùng mang sắc thái gia phả.
- Cỡ chữ thân tối thiểu 14px trên desktop; input, textarea và select tối thiểu 16px ở viewport không quá 768px để tránh iOS auto-zoom.
- Dùng `font-medium` cho label/hành động, `font-semibold` cho nhóm thông tin và `font-bold` có tiết chế cho tiêu đề.
- Copy phải dùng sentence case, diễn đạt hành động rõ ràng và lấy từ message catalog cho UI đa ngôn ngữ.

## 4. Khoảng cách, khung và thành phần

- Scale khoảng cách chuẩn: 4, 8, 12, 16, 20, 24, 32, 40 và 48px. Không tạo khoảng cách lẻ nếu một token đáp ứng được.
- Card mặc định: bo 16px (`rounded-2xl`), viền stone, bóng nhẹ. Input và control: bo 12px (`rounded-xl`). Button chính có thể bo tròn hoàn toàn (`rounded-full`) khi không gây hiểu nhầm về trạng thái.
- Vùng nội dung theo thứ tự ưu tiên: `px-4` ở mobile, `sm:px-6` ở tablet, và container có `max-width` ở desktop. Không để nội dung hoặc toolbar tạo horizontal scroll.
- Hành động icon-only phải có tên truy cập (`aria-label` hoặc text visually hidden), trạng thái focus-visible và vùng tương tác tối thiểu 44px × 44px.
- Dùng amber 400/500 cho focus ring trên bề mặt light và dark; focus không được chỉ dựa vào thay đổi màu nền.

### Header states

- `default`: header giữ nền phù hợp với bề mặt trang và nhận diện luôn đọc được.
- `sticky`: chỉ thêm nền/viền/bóng nhẹ khi nội dung cuộn phía dưới; không làm thay đổi thứ tự focus hoặc chiều cao target.
- `mobile`: ưu tiên BrandLogo, một hành động thiết yếu và trigger menu 44px; các mục điều hướng còn lại vào overflow menu.
- `menu-open`: trigger phản ánh trạng thái mở bằng `aria-expanded`, menu ở layer dropdown (`z-index: 40`) và có thể đóng bằng Escape.

### Button states

- `default`, `hover`, `active` và `focus-visible` phải giữ nhãn đọc được, tương phản đủ và không đổi kích thước layout.
- `disabled`: không nhận tương tác, giảm độ nổi bật vừa phải nhưng vẫn đọc được; không dùng disabled để che lỗi validation.
- `loading`: giữ nguyên kích thước/nội dung ngữ nghĩa của action, chặn submit lặp và công bố trạng thái cho assistive technology.

### Menu states

- `closed`: không còn trong thứ tự tab và không che nội dung.
- `opening`/`open`: chỉ dùng motion 150–200ms khi không có `prefers-reduced-motion`; focus đi vào menu theo hành động người dùng.
- `open`: click ngoài, Escape hoặc chọn một mục sẽ đóng menu và trả focus về trigger khi phù hợp.

### Loading states

- `inline`: dùng cho button, row hoặc vùng dữ liệu nhỏ; giữ layout để tránh content shift.
- `page`: đặt loading indicator và nhãn ngắn trong vùng nội dung, không che điều hướng hoặc thông tin đã sẵn sàng.
- Không dùng animation bắt buộc; luôn tôn trọng `prefers-reduced-motion`.

### Error states

- `field`: liên kết message lỗi với control qua `aria-describedby`, đặt `aria-invalid` và giữ lỗi sát field.
- `section`/`page`: giải thích điều gì thất bại, phần nào không bị ảnh hưởng và hành động phục hồi cụ thể.
- Lỗi dùng màu semantic cùng text/icon; không chỉ truyền đạt bằng màu hoặc toast tự biến mất.

## 5. Responsive và mobile-first

| Viewport | Quy tắc bắt buộc |
| --- | --- |
| 320px | Không horizontal overflow. Header chỉ giữ nhận diện, hành động thiết yếu và menu overflow; mọi target chạm đạt 44px. |
| 375px | Giữ layout một cột khi control không vừa; label dài được wrap hoặc rút gọn có chủ đích, không che logo. |
| 768px | Có thể chuyển từ cột sang hàng cho toolbar; giữ khoảng đệm tối thiểu 24px và không ép search/menu cùng một hàng nếu bị tràn. |
| 1280px | Dùng không gian rộng cho panel phụ và lưới nội dung, nhưng giới hạn bề rộng dòng chữ và giữ hierarchy nhất quán. |

Breakpoint là ngưỡng điều chỉnh bố cục, không phải lý do để giảm khả năng truy cập. Ưu tiên `min-width: 44px` / `min-height: 44px` cho control cảm ứng; icon có thể 16–24px nhưng vùng bấm không được nhỏ hơn 44px.

## 6. Layer, motion và accessibility

### Layering

| Lớp | z-index | Ví dụ |
| --- | ---: | --- |
| Nội dung thường | `0` | Trang, card, form |
| Header sticky / toolbar | `20` | Điều hướng cố định |
| Dropdown / popover | `40` | Menu, language selector |
| Modal overlay và dialog | `50` | Xác nhận, AI modal |
| Toast / trạng thái khẩn | `60` | Thông báo tạm thời |

Không dùng z-index tuỳ tiện giữa các lớp này. Tạo stacking context mới chỉ khi cần để cô lập một component.

### Motion và khả năng truy cập

- Transition thông thường: 150–300ms, chỉ cho phản hồi trực tiếp như hover, menu và thay đổi trạng thái; không dùng chuyển động trang trí liên tục.
- Luôn tôn trọng `prefers-reduced-motion`: giảm hoặc tắt animation/transform không cần thiết, không cản trở việc đọc hay thao tác.
- Mọi thao tác phải dùng được bằng bàn phím, có focus-visible rõ, và giữ focus trong modal cho đến khi đóng.
- Không chỉ truyền đạt lỗi/trạng thái bằng màu. Cung cấp text, icon có tên truy cập hoặc `role` phù hợp.
- Duy trì tương phản WCAG AA tối thiểu cho chữ và control; kiểm tra riêng cả light/dark mode.

## 7. BrandLogo

`BrandLogo` là primitive duy nhất cho nhận diện ở các top-level header trong đợt remediation tiếp theo. Nó luôn:

- dùng đúng asset `/logo.svg` (mái đình hai tầng trên ba nhánh con cháu), không thay bằng icon khác; các tệp PNG và favicon xuất từ chính tệp này;
- liên kết tới `/` bằng một link có accessible site name `Gia Tộc Số`;
- render ảnh có kích thước nội tại 32px × 32px, `alt=""` vì tên truy cập nằm trên link;
- cung cấp vùng tương tác tối thiểu 44px × 44px, không làm méo ảnh và không cắt logo;
- không dùng text brand như ảnh; text phải có thể đọc bởi assistive technology.

| Variant | Bối cảnh | Nội dung hiển thị |
| --- | --- | --- |
| `public` | Header công khai | `/logo.svg` 32px + tên `Gia Tộc Số`; tên có thể ẩn trực quan ở 320px khi link vẫn có accessible site name. |
| `dashboard` | Header đã đăng nhập | `/logo.svg` 32px + tên `Gia Tộc Số`; ưu tiên nhận diện hơn tiêu đề trang khi không đủ chỗ. |
| `compact` | Toolbar/mobile/không gian hẹp | Chỉ `/logo.svg` 32px trong target 44px; link vẫn có accessible site name `Gia Tộc Số`. |

Không thêm variant thứ tư nếu chỉ khác spacing hoặc breakpoint; hãy điều chỉnh layout của nơi sử dụng. Logo không phải control toggle và không có tooltip trùng lặp khi đã có accessible name.

All `BrandLogo` variants honor dark mode. Trên nền dark, asset `/logo.svg` giữ nguyên tỷ lệ và vùng 44px; text brand dùng `dark:text-stone-200` hoặc token tương đương có tương phản AA, còn hover/focus vẫn dùng accent amber đã quy định.
