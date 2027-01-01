# Changelog

Tất cả thay đổi đáng chú ý của dự án sẽ được ghi nhận tại đây.

Các mục phát hành cũ có thể nhắc Supabase để phản ánh lịch sử; runtime hiện tại dùng PostgreSQL/Prisma và local JWT.

Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/),
phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

## [Chưa phát hành]

### Sửa lỗi
- Chuyển hướng sau đăng nhập Google/Facebook và sau khi bấm liên kết xác nhận email giờ dùng đúng địa chỉ người dùng mở (giapha.go7s.net, https), không còn trỏ về địa chỉ nội bộ 0.0.0.0:3000 khi chạy sau proxy.

### Bảo mật
- Lời mời ghi riêng một email chỉ có hiệu lực khi người nhận chứng minh giữ email đó: đăng nhập Google/Facebook với email đã được nhà cung cấp xác minh, hoặc bấm liên kết xác nhận gửi tới email đó (ký bằng khoá máy chủ, hạn 3 ngày). Trước đây ai đăng ký bằng đúng chuỗi email là vào được gia phả.
- Nâng `glob` (qua next-swagger-doc) lên bản đã vá năm lỗ hổng mức thấp và trung bình; `pnpm audit --prod` không còn cảnh báo nào.
- Thành viên thường không còn xóa hay thêm được ảnh hồ sơ của người khác qua API; nay cần quyền biên tập, đúng như giao diện.
- Bỏ địa chỉ ghi thẳng một mục thư viện ảnh với đường dẫn tự khai: xóa mục đó từng xóa được tệp của dòng họ khác.
- **Đổi mật khẩu** phải nhập mật khẩu cũ; các thiết bị khác bị đăng xuất ngay. Trước đây ai cầm máy đang đăng nhập cũng đổi được mật khẩu.
- Mã đăng nhập đã đăng xuất, hoặc của tài khoản vừa bị khóa, không còn dùng được với API.
- Quản trị viên không còn đổi quyền hay khóa được quản trị viên cấp cao ở trang quản trị người dùng.
- Lời mời không mở lại được tài khoản đã bị khóa.
- **Bot của chi** (Telegram, Zalo) đọc thành viên và sự kiện của mọi dòng họ và trả lời bất kỳ ai nhắn tới; nay chỉ đọc dòng họ của mình và chỉ trả lời nhóm đã khai báo. Khóa bot lưu mã hóa, không gửi lại trình duyệt; chỉ quản trị của dòng họ đó thiết lập được.
- Công tắc **"Cho phép đăng ký tài khoản mới"** trước đây không có tác dụng; nay tắt là người lạ không tạo được tài khoản, chỉ link mời của dòng họ còn dùng được.
- Đăng nhập Google, Facebook: tài khoản mới phải chờ duyệt như mọi tài khoản, người đã bị khóa không vào được, và chỉ nối vào tài khoản có sẵn khi email đã được xác minh.
- Khóa Resend lưu mã hóa và không gửi lại trình duyệt.
- Bỏ hai địa chỉ thử nghiệm đọc ảnh và nhận khuôn mặt: chúng trả dữ liệu bịa và không kiểm tra đăng nhập.
- Khóa của dịch vụ AI chung được lưu mã hóa và không còn gửi lại trình duyệt; chỉ hiện 4 ký tự cuối. Đổi địa chỉ thì phải nhập lại khóa.
- Bot Telegram khi hỏi AI đọc danh sách tổ tiên của mọi dòng họ; nay chỉ đọc dòng họ của bot. Giới hạn gói, sửa thành viên và cấu hình AI luôn tính theo dòng họ đã xác minh của người gọi.
- Khi chưa cấu hình VNPay, người lạ có thể tự tạo xác nhận thanh toán để mở Pro; nay mọi xác nhận đều bị từ chối nếu thiếu khóa.
- Một dòng họ trả tiền không còn bật Pro cho mọi dòng họ; trang kết quả thanh toán không còn chèn nội dung từ địa chỉ vào HTML.

### Thêm
- **Trợ lý sửa theo gia đình**: sửa cùng lúc cho "các con của ông A" hay "anh chị em của A" mà không cần biết đời thứ mấy; thêm lệnh nhanh /con, /doi và /chi.
- Danh mục nghĩa trang từ bản đồ mở OpenStreetMap nay có diện tích, đường bao rút gọn và liên kết tới chỗ trên bản đồ; thêm vào nghĩa trang của dòng họ thì mang theo đường bao. Mỗi tháng một lượt tự động đọc lại bản đồ và mở yêu cầu cập nhật khi có thay đổi.
- **Trợ lý nhận xét số liệu** ở trang Thống kê: đọc các con số đang hiện (cả họ, một chi hay con cháu một người), nêu điều nổi bật, điều cần chú ý (dữ liệu thiếu, hồ sơ có thể ghi sai) và việc nên làm. Chỉ con số được gửi đi, không có tên ai.
- **Tử vi**: lời khuyên chọn vợ, chọn chồng theo tuổi hợp, và lời khuyên cho từng tháng âm lịch trong năm. Mô hình chỉ biết tuổi hơn kém, không biết năm sinh.
- **Trả lời hiện dần**: câu trả lời của trợ lý hiện từng chữ khi mô hình đang viết, thay vì chờ viết xong. Khi mô hình chuyển sang tra cứu, phần đã hiện được thay bằng câu trả lời sau cùng. Dịch vụ không gửi được từng phần thì vẫn trả lời cả câu như trước.
- **Nói thay gõ trong trợ lý**: nút micro bên cạnh ô gõ. Hai cách nghe, người dùng chọn một lần: bằng trình duyệt (Chrome, Edge, Safari; giọng nói gửi tới Google hoặc Apple để nhận dạng), hoặc ngay trên máy bằng TinyASR của Telegram (mã nguồn mở Apache 2.0): giọng nói không rời máy, tải khoảng 38 MB lần đầu rồi giữ trong máy, nhận tiếng Việt. Chữ hiện dần trong ô gõ khi đang nói. Các tệp của TinyASR được tải khi dựng ảnh Docker, ghim theo một commit và kiểm tra SHA-256 (`scripts/fetch-tinyasr.sh`). Trang giờ cho phép micro (`Permissions-Policy: microphone=(self)`).
- **Gửi ảnh cho trợ lý**: nút máy ảnh trong trợ lý gửi ảnh trang gia phả cũ, phả đồ, bia mộ hay giấy tờ. Trình duyệt thu ảnh còn tối đa 1600 điểm ảnh; máy chủ đọc chữ bằng cách dòng họ đã cài (dịch vụ OCR riêng, mô hình AI riêng có xem ảnh) hoặc chương trình đọc chữ đi kèm, rồi trợ lý kể lại những người, đời, quan hệ và ngày tháng đọc được và đề nghị thêm hoặc sửa. Chỉ chữ đọc được lưu cùng cuộc trò chuyện, không lưu ảnh. Mô hình chung bên ngoài không bao giờ được xem chữ trên ảnh.
- **Gộp người trùng:** ở trang Thành viên, nút tìm người trùng nay có "Gộp hai hồ sơ này": bạn chọn giữ hồ sơ nào, mọi thứ của hồ sơ kia (quan hệ, mộ, ảnh, ngày giỗ, chi tiết riêng, điều còn thiếu) chuyển sang rồi hồ sơ kia bị xóa, có ghi trong lịch sử. Trợ lý cũng tìm và đề nghị gộp (`find_duplicates`, `propose_merge`). Không gộp khi hồ sơ bị xóa đang nối với tài khoản, khi một người là tổ tiên của người kia, khi cả hai đều có mộ, hay khi gộp lại thành hơn hai cha mẹ.
- Tìm người trùng nay đưa cả hai hồ sơ giống hệt nhau (trước đây bị bỏ qua) lên đầu.
- **Bong bóng trợ lý** nổi trên mọi trang khi đã đăng nhập: kéo đi chỗ khác được (chuột, ngón tay hoặc phím mũi tên), có chấm báo khi có câu trả lời mới. Trợ lý mở thành cửa sổ nhỏ kéo và đổi cỡ được trên máy tính, tấm trượt từ dưới lên trên điện thoại; nút phóng to mở hết chiều cao (cả màn hình trên điện thoại), nút thu nhỏ đưa về bong bóng. Cuộc trò chuyện được giữ khi chuyển trang, khi tải lại trang và khi sang trang công khai.
- **Thanh toán bằng chuyển khoản**: người dùng quét mã VietQR để mua gói Pro; quản trị trang kiểm tra tài khoản rồi xác nhận, gói được cộng một năm và người nộp nhận thông báo. Có biên nhận để in.
- **Trang Thanh toán cho quản trị cấp cao** (`/admin/subscriptions`): thu nhập theo tháng, giao dịch chờ xác nhận, mọi giao dịch và bảng CSV, ngày hết hạn Pro của từng dòng họ, người giới thiệu, tài khoản nhận tiền.
- **Ủng hộ** (`/ung-ho`): góp tiền tùy tâm; chỉ ghi tên người đã đồng ý, không bao giờ ghi số tiền.
- **Link giới thiệu** của mỗi người; người vào bằng lời mời gia phả cũng được tính cho người mời.
- **Thăm viếng**: thắp hương, thắp nến, dâng hoa (cúc, sen, ly, hồng), dâng quả, mời trà hoặc gửi lời; hoa quả vừa dâng hiện trên mộ trong cảnh 3D. Lời gợi ý theo dịp (ngày giỗ, thanh minh, Tết, mới mất, liệt sĩ), xưng hô đúng với người viếng.
- **Thư gửi người đã khuất**: nơi riêng để viết điều muốn nói; chỉ mình đọc được, trừ khi chia sẻ với cả họ. Không ai trả lời thay người đã khuất, và trợ lý AI không đọc thư.
- **Thuê chăm sóc mộ**: lưu người chăm sóc của họ, giao việc (dọn cỏ, đặt hoa, sơn lại chữ...) kèm hạn và tiền công; người nhận mở bằng link, không cần tài khoản, trả lời và gửi ảnh báo cáo. Trả tiền thẳng cho họ bằng mã VietQR tạo ngay trên máy chủ của mình; hệ thống không giữ tiền.
- **Khu mộ 3D**: người viếng có dáng nam, nữ như thật; xoay từng ngôi mộ và khu mộ ngay trong cảnh.
- **Bản đồ**: tên tiếng Việt, ảnh vệ tinh có tên đường; lấy tọa độ từ vị trí đang đứng, từ ảnh chụp hoặc từ bản đồ mở OpenStreetMap.
- **Trợ lý sửa được hàng loạt**: "con cháu trực hệ ông A theo Công giáo", "đời 3 vào chi Hai"... Trợ lý tự tìm đủ người theo con cháu, tổ tiên, đời, chi, giới tính, còn sống hay đã mất, nơi sinh, tôn giáo hoặc mục còn trống; một thẻ nêu từng người, đang ghi gì và sẽ ghi gì, bỏ chọn được ai không đúng, lưu xong vẫn **hoàn tác** được. Hồ sơ vừa có người khác sửa thì giữ nguyên, mỗi thay đổi có trong lịch sử.
- Trợ lý sửa thêm tôn giáo, tên thánh, giờ sinh, ngày sinh âm lịch, học vấn, chức danh, tiểu sử, đời, dâu rể, chi nhánh, mộ phần; xóa trắng mục ghi sai; thêm cả gia đình một lần; gỡ quan hệ ghi nhầm; nối con nuôi. Lệnh nhanh `/hangloat`.
- Trợ lý trả lời dài hơn, viết tiếp khi câu trả lời bị ngắt, và nhớ được nhiều lượt trò chuyện hơn.
- **Chi nhánh** gộp về một trang: chọn người đứng đầu rồi đưa cả nhánh con cháu, dâu rể vào chi bằng một lần bấm; thêm, bỏ từng người, sắp thứ tự, xem số người, số đời. Thành viên xem được, trước đây chỉ quản trị mở được.
- **Thống kê** thành bảng điều khiển: biểu đồ theo đời, độ tuổi, sinh và mất theo thập kỷ, tuổi thọ, số con, tháng giỗ, tên hay gặp; mỗi biểu đồ có bảng số. Tính riêng cho một chi hay một nhánh. Báo **mừng thọ** năm nay, năm tới và chỗ **có thể ghi nhầm** (cha mẹ trẻ hơn con, mất trước khi sinh...).
- **Xem trước khi phục hồi**: so sánh file với gia phả hiện tại, nêu tên người sẽ bị xóa, thêm, đổi, và tải bản sao dữ liệu hiện tại về máy trước.
- Thêm con trên cây được báo khi **trùng tên với tổ tiên**.
- **Tử vi**: xem từng ngày theo tuổi, chọn ngày tốt cho cưới hỏi, khai trương, động thổ..., vận năm và 12 tháng, nghề hợp mệnh. **Tuổi hợp**: tìm năm sinh hợp để kết hôn. **Phong thủy**: bố trí cửa, bàn thờ, bếp, giường, bàn làm việc.
- **Trợ lý luận giải** tử vi, tuổi hợp, phong thủy từ số liệu đã tính; mô hình không nhận tên hay ngày sinh.
- **Trợ lý biết ai đang hỏi**: hiểu "tôi" và "người này" (hồ sơ đang mở), gợi ý câu hỏi từ chính gia phả, đứng cạnh trang trên máy tính và giữ cuộc trò chuyện khi đóng hay sang trang khác.
- **Lệnh nhanh** `/tim`, `/xungho`, `/gio`, `/thieu`, `/mo`, `/so` trả lời ngay từ dữ liệu, không cần mô hình AI và không tính vào hạn mức; `/them`, `/sua`, `/noi`, `/sukien`, `/nho` để nhờ trợ lý.
- Trợ lý **ghi nhớ** điều bạn nhờ (chỉ bạn thấy, xem và xóa được, không gửi ra dịch vụ bên ngoài), liệt kê người theo đời, xem số liệu, tìm mộ, soạn sự kiện. Thành viên không có quyền sửa gửi được đề xuất qua trợ lý.
- **Thông báo**: trang Thông báo của tôi (lọc, xóa tin đã đọc, chọn loại muốn nhận), báo trước ngày giỗ, sinh nhật, sự kiện 7 ngày và 1 ngày; nội dung hiện theo ngôn ngữ của người đọc.
- **Quản lý AI** cho quản trị viên cấp cao: số câu hỏi theo ngày, dòng họ, người dùng, mô hình; bật tắt từng mô hình dùng chung.
- **Logo và tên Gia Tộc Số**: mái đình hai tầng trên ba nhánh con cháu, dùng cho biểu tượng trang, ứng dụng cài trên điện thoại, trang đăng nhập và trang mời. Khẩu hiệu: Gìn giữ cội nguồn, kết nối muôn đời.
- **Tùy chọn cá nhân**: ngôn ngữ, cỡ chữ (ba mức), nền sáng hay tối, cách ghi ngày và giờ, có tác dụng ngay ở mọi trang; người gốc và chi mở sẵn khi vào cây.
- **Cách xưng hô theo miền**: Bắc, Trung, Nam (Bố, Ba; Mẹ, Mạ, Má; bác gái hay cô), theo người xem hoặc theo dòng họ.
- **Khung chung**: mọi trang quản lý dùng chung một khung: cùng cỡ tiêu đề, cùng lề, cùng cách báo đang tải và báo lỗi.
- **Việc nên bổ sung** ở trang chủ: ai chưa nối, chưa có ngày giỗ, mộ phần, năm sinh, ảnh; bấm là đến đúng danh sách.
- **Tài khoản của tôi** (trong menu ảnh đại diện): họ tên, điện thoại, bạn là ai trong gia phả, các gia phả tham gia, đổi mật khẩu, Google/Facebook, khóa vân tay, thiết bị đang đăng nhập.
- **Đây là tôi**: sau khi vào gia phả, hệ thống gợi ý người trùng tên để nối tài khoản với hồ sơ. Người quản lý nối được ngay, thành viên chờ xác nhận; mỗi người chỉ thuộc một tài khoản.
- **Đề xuất sửa**: thành viên gửi thông tin cần sửa kèm nguồn; chủ, quản trị và biên tập viên xem cũ, mới rồi duyệt hoặc từ chối. Người gửi nhận thông báo.
- **Lời mời**: tạm dừng, mở lại, thêm 30 ngày, thêm lượt, xem ai đã vào bằng lời mời nào; người mời được báo. Đăng nhập Google/Facebook từ trang mời thì vào thẳng dòng họ, kể cả khi đang đóng đăng ký.
- Quản trị viên tạo được **liên kết đặt lại mật khẩu** để gửi tay khi chưa cài email.
- **Báo tham dự** ngày giỗ, họp họ và sự kiện: bấm **Sẽ về** hay **Không về** ngay ở mục Sắp tới hoặc trang sự kiện, chọn số người đi cùng; cả họ thấy tổng số và ai sẽ về.
- **Ghim bài viết**: quản trị dòng họ ghim được tối đa 3 bài lên đầu bảng tin; ghim thêm thì bài ghim lâu nhất tự bỏ.
- **Ngày này năm xưa**: trang chủ nhắc ảnh, sự kiện, bài viết cũ và ngày sinh, ngày mất của người đã khuất trùng với hôm nay.
- **Trang chủ và trang dòng họ mới**: các ô số liệu (thành viên, đời, nam/nữ, mộ phần, ngày sắp tới, độ đầy đủ), số người theo đời, 30 ngày qua, người mới thêm, ngày giỗ và sinh nhật sắp tới. Có nhiều gia phả thì chọn được gia phả muốn xem.
- **Bảng tin như mạng xã hội**: bài viết kèm ảnh, cảm xúc, bình luận, sửa, xóa, ẩn, báo cáo, chép đường dẫn; xen với những gì mọi người vừa làm (thêm người, cập nhật hồ sơ, đăng ảnh, ghi mộ, viếng mộ, kể chuyện, tạo sự kiện, tham gia). Trang tự cập nhật cảm xúc và báo khi có tin mới; ngày sinh nhật, ngày giỗ có sẵn lời để đăng. Bài trong nhóm kín chỉ người trong nhóm thấy, bài bị ẩn chỉ quản trị thấy.
- **Cây 3D** có bộ lọc như các kiểu xem khác: từ đời, đến đời, số đời, ẩn dâu, ẩn rể, ẩn nam, ẩn nữ, cả khi toàn màn hình; nút **Lưu ảnh cây 3D** tạo ảnh PNG lớn có tên và ngày.
- **In và xuất bản**: tên trên bìa tự lấy theo ông bà gốc của phần được in; chọn cỡ chữ, một hay hai cột, mỗi đời một trang mới, bề rộng khung và khoảng cách của sơ đồ, những thông tin muốn in, và viết lời nói đầu.
- **Nghĩa trang 3D dựng từ bản đồ**: nút **Xem 3D** ở trang nghĩa trang chung và trang nghĩa trang của dòng họ dựng đúng những gì đã vẽ: tường theo ranh giới (chừa cổng và lối ra), đường đi, khu lăng, nhà bia, và từng ngôi mộ đúng chỗ, đúng hướng, đúng cỡ. Xem toàn cảnh, từ trên cao, từ cổng, đi bộ giữa các mộ, chọn mộ trong danh sách để đến tận nơi; dùng được trên điện thoại, toàn màn hình. Mộ của mọi dòng họ đều có, người còn sống vẫn không hiện tên.
- Cảnh 3D thật hơn: bầu trời có mây, mặt trời, sao đêm và phản chiếu lên đá; cỏ không còn lặp ô, cây có tán lá thật, cau và tùng.
- **Nối người giữa các dòng họ bạn quản lý**: khi thêm con, vợ chồng, cha mẹ hay thành viên mới, ô tìm hiện cả người ở dòng họ khác mà bạn có quyền sửa. Chọn là người đó có hồ sơ trong họ đang mở, nối với hồ sơ gốc; trùng tên thì được hỏi có phải cùng một người. Sửa tên, ngày tháng, ảnh, nghề nghiệp ở một bên thì bên kia đổi theo, còn cây và đời thứ của mỗi họ vẫn riêng. Hồ sơ có nút mở sang bên kia.
- **Ảnh nghĩa trang**: ai có tài khoản cũng gửi được, hiện công khai sau khi duyệt. Vị trí và ngày chụp lấy từ ảnh; bấm **Đọc chữ trên bia** thì máy gợi ý họ tên, năm sinh, năm mất và tìm mộ trùng tên trong nghĩa trang, người gửi xem lại rồi mới lưu. Có ảnh 360 tự chụp, dấu máy ảnh trên bản đồ và nút mở ảnh 360 của Google Maps ở nghĩa trang và mộ.
- Tải ảnh mộ của gia đình có kèm vị trí thì được hỏi có dùng làm vị trí ngôi mộ không.
- Đọc chữ trên bia dùng được ngay, không cần cấu hình: mô hình AI của dòng họ nếu có, không thì chương trình đọc chữ ngay trên máy chủ.
- **Ô tìm kiếm trong các danh sách dài**: tỉnh thành, xã phường, chọn người (sinh phần, người trông mộ, người nằm cùng, tử vi, nối quan hệ…), nghĩa trang, chi. Gõ không cần dấu; trên điện thoại danh sách mở rộng cả màn hình. Các ô tìm người có sẵn nay cũng tìm được không dấu.
- **Vẽ nghĩa trang trên bản đồ** (nền vệ tinh): ranh giới, đường đi, cổng, khu lăng mộ, mộ đơn, mộ đôi, nhà đài, đúng kích thước theo mét. Bấm để đặt, kéo để dời, xoay, đổi cỡ; có hoàn tác, vị trí đang đứng và toàn màn hình, dùng được trên điện thoại. Khu lăng dời hay xoay thì các mộ bên trong đi theo; mộ của dòng họ xếp được theo sơ đồ khu.
- Trang nghĩa trang chung hiện đường đi, cổng, khu của từng dòng họ và mộ đúng kích thước. Bản vẽ của thành viên chờ duyệt, người duyệt xem ngay trên bản đồ phần nào thay đổi.
- Mộ có tọa độ nằm trong một nghĩa trang mà hồ sơ chưa ghi thì được **gợi ý đưa vào**. Bản đồ mộ của dòng họ tô màu theo nghĩa trang, đời, nhánh hoặc tình trạng chăm sóc.
- **Mọi kiểu xem cây** (sơ đồ, sơ đồ tư duy, bong bóng, danh sách, 3D) và phần xem trước bản in có nút **Xem toàn màn hình**; bấm lại hoặc phím Esc để thoát.
- Số đời được **tự tính theo quan hệ** cha mẹ, vợ chồng khi chưa nhập, ở danh sách, hồ sơ, thẻ người, thống kê, dòng thời gian, mộ phần và bản in. Số đã nhập giữ nguyên và là mốc để tính người khác.
- Sách gia phả in thêm tên khác, ngày sinh và ngày mất đầy đủ, nơi an táng của người đã mất; sơ đồ cây báo rõ có bao nhiêu người chưa nối nên không in được.
- Thống kê có danh sách người đã mất **chưa ghi ngày mất**; bấm vào tên trong các danh sách còn thiếu để mở hồ sơ và bổ sung.
- **Sửa thông tin gia phả** (tên, giới thiệu, vùng miền, ngày giỗ tổ) và **Thêm gia phả** có trong menu Quản lý gia phả và trong ô chọn dòng họ. Trước đây tên gia phả không sửa được ở đâu.
- Hồ sơ thành viên hiện **nơi an nghỉ** ngay trên đầu: hình mộ, nghĩa trang, chữ trên bia, mở hồ sơ mộ, bản đồ, trang tưởng nhớ; người nằm chung mộ được dẫn tới ngôi mộ đó. Hồ sơ mộ hiện ngày sinh, ngày mất và dẫn về hồ sơ người.
- **Nghĩa trang chung** (`/nghia-trang`, ai cũng xem được): mỗi nghĩa trang một trang với bản đồ, mộ của mọi dòng họ (mỗi họ một màu), tìm theo tên và bảng tin. Người còn sống có sinh phần không hiện tên. Dòng họ chọn nghĩa trang của mình từ danh sách, trong hồ sơ mộ hay ở mục Nghĩa trang.
- **Đóng góp và duyệt nghĩa trang**: người có tài khoản gửi nghĩa trang mới, sửa thông tin, thêm mộ của người ngoài gia phả; quản trị hệ thống, người quản lý nghĩa trang và quản trị dòng họ có mộ ở đó duyệt tại "Đóng góp nghĩa trang", có lịch sử và lời nhắn.
- **Trợ lý AI của từng dòng họ** dùng được mô hình ở địa chỉ mạng nội bộ khi super admin đã khai báo cùng địa chỉ đó ở `/admin/ai-settings`; có Thử kết nối, danh sách mô hình để chọn và nút xóa khóa. Trước đây luôn báo "Private address refused".
- Viết nháp tiểu sử và giải thích quan hệ dùng được mô hình trên máy riêng và dịch vụ chung, không bắt buộc khóa riêng; dịch vụ bên ngoài không nhận tên người còn sống.
- **Bot của chi làm lại**: lưu được nhóm chat, `/lichgio` tính theo ngày âm, `/id` cho biết số nhóm để khai báo, `/hoi` hỏi trợ lý của dòng họ.
- **Thiết kế khu lăng** ở trang từng nghĩa trang, xem 3D ngay khi chọn: kích thước, hướng cổng (kèm sơn hướng và liên kết xem theo tuổi), khoảng cách hàng và ô; năm mẫu bàn tòa với vị trí, chiều cao, chiều rộng, màu đá, chữ chính giữa và câu đối; hàng rào tường, lan can đá hoặc cây xanh (có sẵn cỡ 45 cm); nền cỏ, gạch, đá; cổng; kiểu và màu mộ chung. Sơ đồ đánh dấu được mộ xây sẵn chưa có người.
- **Tùy chọn từng ngôi mộ**: rộng, dài, cao, màu đá, ghế băng đá, có mái hoặc không mái.
- Người chưa thuộc dòng họ nào được chỉ cách tạo hoặc tham gia gia phả, thay cho câu báo lỗi ở các trang thành viên, thống kê, mộ phần...
- **Tử vi và phong thủy làm lại**: lá số 12 cung đầy đủ sao, đại hạn, tiểu hạn và lời giải cho từng cung; nhập giờ sinh trong hồ sơ thành viên; thêm trang Xem tuổi hợp và bảng năm xây sửa (Kim lâu, Hoang ốc, Tam tai); la bàn Bát trạch xoay theo hướng thật của điện thoại. Các bảng an sao và cung phi bị sai trước đây đã được sửa và đối chiếu với một thư viện độc lập.
- **Cùng viếng mộ**: người trong một dòng họ ở cùng khu mộ 3D thấy nhau thành nhân vật có tên, thấy ai vừa thắp hương. Mặc định không hiện mình, mỗi người tự bật ở từng thiết bị; vị trí chỉ là chỗ đứng trong cảnh 3D, giữ vài giây và không lưu lại. Có danh sách các lượt viếng gần đây.
- **Thông báo riêng từng dòng họ**: quản trị dòng họ tự nối nhóm Telegram và Zalo của họ mình trong Cài đặt; sự kiện mới và lời nhắc chỉ gửi vào nhóm đó. Trước đây một cài đặt chung nhận sự kiện của mọi dòng họ; khi máy chủ có đúng một dòng họ, cài đặt cũ được chuyển sang. Khóa được lưu mã hóa.
- Sự kiện mới hiện trong "Hoạt động" của dòng họ.
- **Lượt viếng cả nước**: số lượt viếng theo tỉnh của mọi dòng họ, không hiện tên hay vị trí của ai.
- Mục "Dịch vụ bên ngoài" trong Cài đặt AI nhận cả địa chỉ trong mạng nội bộ (ví dụ một máy chủ trung chuyển); bấm **Thử kết nối** thì hiện danh sách mô hình để chọn, và báo rõ khi không tới được, trả lời quá lâu hay sai định dạng.
- **Lượt viếng trên Bản đồ**: ai vừa thắp hương cho mộ nào, bấm vào để đến nơi; mộ đang có hương có ngọn lửa; nghĩa trang cho biết số lượt viếng và số người trong họ đang ở đó.
- Danh sách nghĩa trang có thêm Nghĩa Phong, Quần Lạc, Thành An, Giáp Nghĩa và Thánh địa Mồ Côi ở xã Hồng Phong, Ninh Bình, kèm tọa độ. Tên gõ đúng được xếp trước tên chỉ có cùng các chữ.
- **Kết nối ứng dụng AI (MCP)**: quản trị dòng họ tạo khóa ở Cài đặt gia phả để Claude Code, Cursor... đọc gia phả qua `/api/mcp`. Chỉ đọc, chỉ một dòng họ, giữ kín người còn sống trừ khi cho phép, thu hồi được ngay.
- **Nhập khóa mô hình AI ngay trong ứng dụng**: super admin đặt địa chỉ, tên mô hình và khóa của máy riêng hoặc dịch vụ bên ngoài ở `/admin/ai-settings`, có nút Thử kết nối; không cần sửa biến môi trường.
- **Menu gọn còn năm mục**: Trang chủ, Cây gia phả, Thành viên, Ngày giỗ và sự kiện, Khác. Các trang gần nhau thành thẻ của một mục; địa chỉ cũ vẫn dùng được.
- **Dễ đọc hơn**: phóng chữ nhỏ và làm đậm chữ mờ, thêm chế độ **Chữ to** trong menu tài khoản. Mẫu thêm thành viên chỉ hỏi điều cần thiết, phần còn lại mở khi cần.
- **Trình duyệt**: các trang chính được kiểm tra trên nhân của Chrome, Firefox và Safari; trình duyệt quá cũ có lời nhắc cập nhật.
- **Trợ lý gia phả** (biểu tượng ở thanh trên cùng): kể về người thân bằng lời, trợ lý điền sẵn từng thẻ để kiểm tra rồi mới lưu; nhận ngày giỗ âm lịch, báo người trùng tên, nối cha mẹ, vợ chồng, con. Hỏi được cách xưng hô, ngày giỗ sắp tới, thông tin còn thiếu, nghĩa trang. Các cuộc trò chuyện được lưu riêng cho từng người, mở lại và xóa được. Ưu tiên mô hình trên máy riêng (`LOCAL_AI_URL`), rồi dịch vụ quản trị viên chọn (không gửi tên người còn sống); dòng họ có khóa riêng thì dùng khóa đó. Số câu hỏi mỗi tháng theo gói, quản trị viên đặt được. Thử mô hình khác bằng `scripts/try-assistant.ts`.
- **Xem 3D toàn màn hình và nhiều kiểu xem**: khu mộ có toàn cảnh, từ trên cao, từ cổng, đi bộ, tự bay quanh; cây gia phả có toàn cây, từ trên, từ gốc, gần cụ tổ, ẩn hiện lá; từng ngôi mộ xem bốn phía. Ánh sáng ngày, chiều, đêm. Chạy được trên iPhone.
- **Tìm nghĩa trang, lăng mộ**: danh mục gần 1.000 nơi trên cả nước (hơn 300 nghĩa trang liệt sĩ, lăng mộ, nghĩa trủng, đất thánh nhà thờ, đất chùa). Gõ tên hoặc quê quán, cả tên xã cũ, để xem nơi gần nhất rồi thêm vào gia phả. Nơi mới biết xã mà chưa có tọa độ thì ghi rõ. Dữ liệu OpenStreetMap (ODbL), chưa đầy đủ; làm mới bằng `node scripts/update-cemeteries.mjs`.
- **Nhận link bản đồ**: dán link Google Maps, Apple Maps (cả link rút gọn), OpenStreetMap hoặc tọa độ để ghim mộ và nghĩa trang.
- **Nghĩa trang liệt sĩ 3D**: đài Tổ quốc ghi công, mộ đồng đều, bia có sao vàng và chữ "LIỆT SĨ". Thêm loại lăng mộ và nghĩa trủng, mộ vô chủ, đồng nhi.
- **Địa chỉ theo đơn vị hành chính hiện hành**: ô quê quán (mới trong hồ sơ), địa chỉ, nơi ở, nghĩa trang, mộ và sự kiện gợi ý theo 34 tỉnh, thành phố và 3.321 xã, phường, đặc khu, gồm các thay đổi có hiệu lực đến 20/9/2026. Gõ tên cũ trước tháng 7/2025 cũng ra tên mới, hoặc chọn từ hai danh sách. Danh sách nằm trong `data/places/`, làm mới bằng `node scripts/update-places.mjs`; trang quản trị đơn vị hành chính chuyển thành trang tra cứu.
- **Biểu tượng đồng bộ**: bỏ các hình cảm xúc (emoji) mỗi máy hiện một kiểu, thay bằng một bộ biểu tượng cùng nét, cùng màu ở cây, chi nhánh, mộ phần, thống kê, sự kiện, trang tưởng nhớ. Người đã mất dùng hoa sen thay cho đầu lâu. Biểu tượng chi đã chọn trước đây vẫn giữ nguyên lựa chọn.
- **In và xuất bản** (tab cạnh Cây gia phả): sách gia phả, sơ đồ cây hoặc danh sách; khổ điện thoại, màn hình máy tính, A5 đến A0, một tờ vừa cả cây hoặc nhiều tờ A4 để ghép. Xem trước từng trang trên web và xem chính tệp PDF trước khi tải; tải PDF, tải ảnh hoặc gửi thẳng từ điện thoại. Chọn được chi, một người và con cháu, khoảng đời, màu, có in năm sinh người còn sống hay không. Thay cho hai mẫu PDF cũ (`/api/v1/export/giapha-pdf` và `/api/v1/export/traditional` đã bỏ).
- **Mẫu mộ 3D có sẵn**, chọn bằng hình ở trang từng ngôi mộ và xem thử trước khi lưu: mộ đá, mộ tròn, mộ có mái che, mộ đất, tháp để tro cốt, hũ tro cốt; mộ đôi hai bia hoặc một bia chung. Người còn sống thì bia khắc chữ đỏ (sinh phần), kể cả khi chỉ một bên của mộ đôi.
- **Mẫu mộ theo vùng miền**: miền Bắc (mộ đá hai mái, lăng lan can và cuốn thư, mộ đôi), miền Trung (mộ tròn trong bửu thành có bình phong, lăng khảm sành sứ, mộ đôi), miền Nam (đá hoa cương mái bằng, mộ mai rùa, nhà mồ đôi mái ngói); thêm mộ có thánh giá và mộ Hồi giáo.
- **Bia mộ theo tôn giáo và ảnh chân dung**: bia khắc hoa sen, bánh xe pháp, thánh giá (kèm tên thánh), Thiên Nhãn hoặc trăng sao theo hồ sơ, chọn lại được cho từng mộ; ảnh thành viên hiện trên bia bằng khung sứ bầu dục, có thể tắt. Mộ Hồi giáo không hiện ảnh.
- Trang **Nghĩa trang**: thông tin, người trông coi, vị trí, ranh giới vẽ trên bản đồ đường phố hoặc vệ tinh (tự tính diện tích), sơ đồ từng ô mộ; đánh dấu mộ của gia đình khác, tự xếp theo đời và nhánh.
- **Đi bộ thăm mộ** trong khu mộ 3D bằng phím, nút mũi tên hoặc kéo tay; mộ đứng đúng ô trên sơ đồ, cổng và tường theo vùng miền. Mộ của gia đình khác là bia trơn, không tới gần được.
- **Khu mộ con cháu**: cụ tổ ở trong cùng, con cháu xếp theo đời và theo nhánh, có bàn thờ chung gần cổng; vợ chồng chung một mộ chỉ vẽ một lần.
- **Chạm vào một người trên cây** (sơ đồ cây, tư duy, bong bóng, 3D) hiện thẻ ngắn: năm, đời, cha mẹ, vợ chồng, con; thêm cha, mẹ, vợ, chồng, con ngay tại đó; hoặc xem cây riêng từ người này.
- Sơ đồ cây, tư duy và bong bóng kéo, phóng to bằng tay như bản đồ, có nút **Toàn cây**; mở ra ở cỡ chữ đọc được. Mỗi nhánh lớn một màu.
- Danh sách thành viên chia theo đời, ghi con của ai và vợ chồng là ai để phân biệt người trùng tên.
- **Cây 3D lớn lên theo năm sinh**: người sinh trước ở thấp, sinh sau ở cao; cây cao theo số đời; nhánh đông con cháu thì to, nhánh ít người thì nhỏ. Có thước năm bên cây, thanh kéo theo năm và nút xem cây lớn lên từ cụ tổ đến nay. Chạm vào cành để mở cây của nhánh đó (có hỏi lại, và nút quay về cây trước), chạm vào tên để xem người đó. Cây có vỏ, rễ, lá, bãi cỏ và bóng nắng.
- Trang **Nối người thân**: chọn cha, mẹ, vợ chồng và nhiều con cùng lúc cho từng người, danh sách xếp theo tuổi phù hợp; trang Thành viên báo còn bao nhiêu người chưa nối. Máy chủ từ chối cách nối làm một người thành tổ tiên của chính mình.
- Nút **Viết nháp bằng AI** cho tiểu sử khi sửa thành viên, dùng khóa AI của dòng họ. Bản nháp chỉ được lưu khi người sửa bấm lưu; điện thoại, CCCD, địa chỉ, email không gửi cho AI.
- **Cài ứng dụng** lên màn hình chính điện thoại từ trang tổng quan hoặc Tùy chọn cá nhân, có lối tắt tới mộ phần, sự kiện, thành viên.
- Trang **Gói dịch vụ**: gói đang dùng, ngày hết hạn, gia hạn, lịch sử thanh toán.
- Cảnh 3D tự giảm độ nét rồi tắt bóng đổ khi điện thoại vẽ không kịp, thay vì giật.
- `scripts/restore-coolify.sh` phục hồi production trên Coolify từ bản sao lưu hằng ngày, tự sao lưu dữ liệu hiện tại trước.
- Bản sao lưu trên Coolify tự chép sang kho S3 ở máy khác khi đặt `BACKUP_S3_*`.
- Menu Cài đặt có mục **Trợ lý AI** (trang cấu hình trước đây không có liên kết).

### Sửa
- Trên điện thoại: tên trong danh sách sự kiện xuống dòng thay vì bị cắt còn vài chữ, và cuối mỗi trang chừa chỗ để bong bóng trợ lý không che nội dung.
- Trang chủ: các dòng cập nhật nhỏ (thêm người, sửa hồ sơ, thắp hương, ghi mộ, có người vào họ) nay gọn một dòng chữ nhỏ, nêu tối đa ba tên, không còn chiếm chỗ như bài viết.
- Trợ lý sửa hàng loạt theo danh sách tên: không còn báo "không có ai" khi mô hình lặp lại nơi sinh cần ghi thành điều kiện lọc. Khi các điều kiện cộng lại không còn ai, trợ lý được biết mỗi điều kiện tìm được bao nhiêu người và đời thật của họ, để tự sửa lời gọi.
- Trợ lý không còn từ chối sửa hàng loạt khi mô hình điền sẵn đời 0, tôn giáo để trống hay "chưa rõ" cho điều kiện không dùng; gặp lỗi tự sửa được thì nó gọi lại thay vì hỏi người dùng.
- Bảng Hiển thị ở Cây gia phả trên điện thoại không còn tràn ra mép trái, nền đặc để không lẫn với thẻ trên cây, và cuộn được khi dài.
- Thẻ thêm người của trợ lý: khi gia phả đã có người cùng tên, bạn chọn được "Là người đã có" để ghi điều vừa kể (địa chỉ, năm sinh...) vào hồ sơ đó thay vì tạo thêm một người trùng.
- **Trợ lý gia phả** ghi được địa chỉ nơi ở (một người, cả nhà hoặc cả nhóm), không còn nhét địa chỉ vào ghi chú hay thêm trùng người đã có.
- Trợ lý sửa cả nhóm (ví dụ con cháu trực hệ theo Công giáo) không còn báo lỗi khi mô hình ghi tôn giáo vào điều kiện lọc.
- Trợ lý không còn nói "đã đề nghị, bấm Lưu" khi chưa tạo thẻ nào; hỏi "có bao nhiêu công cụ" thì kể đúng các công cụ đang có.
- Trợ lý trả về nhiều tên hơn trong một lần: tới 40 tên cho mỗi mục còn thiếu, 60 ngày sắp tới, 300 người khi liệt kê.
- Đổi mật khẩu đôi khi đẩy chính người đổi ra trang đăng nhập.
- Chi nhánh mới tạo không lưu người đứng đầu đã chọn.
- Từ nửa đêm đến 7 giờ sáng, ngày giỗ và sinh nhật của hôm nay bị báo là "Ngày mai"; nay luôn tính theo giờ Việt Nam.
- Tạo nhóm trong dòng họ luôn báo lỗi; nay tạo được. Thông báo nhắc tên không còn hiện mã tài khoản mà hiện tên người.
- Bài của nhóm kín không còn lọt ra bảng tin của cả họ; bài bị ẩn không còn hiện ở trang nhóm và thư viện ảnh của nhóm.
- Nút xem cây từ hồ sơ mộ nay mở đúng người đó.
- Ảnh mộ chụp bằng điện thoại không còn nằm ngang, và tệp lưu lại không còn ghi nơi chụp hay thông tin máy.
- Mọi liên kết xem vị trí mộ, nghĩa trang mở bằng Google Maps (trước đây hồ sơ mộ và trang tưởng niệm mở OpenStreetMap).
- Trang Mộ phần hiện ảnh của từng người, ở danh sách, giỗ sắp tới, người chưa có mộ, bản đồ và cảnh 3D.
- **Thư viện ảnh** không tải được ảnh nào: trang tìm khóa đăng nhập sai tên nên dừng trước khi gửi. Nay tải được nhiều ảnh một lần, báo tên ảnh nào hỏng và chỉ gửi lại ảnh đó; ảnh được xoay đúng chiều, thu gọn và bỏ vị trí chụp. Xóa ảnh có hỏi lại, xóa cả tệp, dùng được trên điện thoại; bấm ảnh nào mở đúng ảnh đó; album hiện tên thật.
- Sách và danh sách in dồn mọi người vào "Chưa rõ đời" khi chưa nhập số đời, và xếp lẫn các nhà; nay chia theo đời, con nhà anh trước nhà em, vợ chồng đứng cạnh nhau. Ngày giỗ được đổi từ ngày dương khi chỉ biết ngày dương.
- Thống kê theo chi hoặc theo một người báo 0 đời, đếm cặp vợ chồng của cả họ, bỏ sót dâu rể; mỗi dâu rể bị tính là một nhóm huyết thống; người nhỏ tuổi nhất có thể là người đã mất.
- Ứng dụng tự nối lại Redis sau khi Redis khởi động lại; trước đây phải khởi động lại ứng dụng thì đăng xuất mới thu hồi được phiên.
- Nén hương vừa thắp trong nghĩa trang 3D được báo ngay cho người đang cùng viếng.
- **Ngày giỗ chỉ nhập âm lịch** không được tính ở trang mộ, lịch giỗ, lời nhắc và bot; nay được tính. Người mất vào tháng nhuận hoặc ngày 30 cũng có giỗ hằng năm.
- Cửa sổ hồ sơ mở từ danh sách, cây và lịch giỗ không biết người đó đã có mộ, và có thể ghi đè hồ sơ mộ bằng ô trống.
- Ngày mất lấy từ ảnh bia hoặc tệp nhập vào nay tự đánh dấu đã mất và có cả ngày âm.
- Mạng chậm: chữ gõ vào các biểu mẫu có bản đồ không còn biến mất trong lúc bản đồ đang tải.
- Khi có lỗi, trang hiện câu tiếng của người dùng thay cho câu tiếng Anh của máy chủ.
- Xóa được ngay thông báo chung vừa đăng.
- Bỏ các công tắc không điều khiển gì: trang chủ công khai, thời tiết, liên kết nhanh, trung tâm thông báo, lịch, giao diện và tên trang trong Cài đặt hệ thống.
- Mẫu thành viên không còn làm mất chữ gõ khi trang chưa tải xong.
- **Lịch sử chỉnh sửa** ghi đủ mọi thay đổi: từng mục đã sửa với giá trị cũ và mới, nối và gỡ người thân, thay đổi qua trợ lý; xóa thành viên trước đây không để lại dấu vết. Việc ghi do máy chủ làm nên không sửa giả được.
- Biểu mẫu mộ phần hiện đúng tên các trạng thái mộ thay vì mã.
- Mục **Cây gia phả** mở thẳng cây của gia phả đang chọn; cây bắt đầu từ cụ có nhiều con cháu nhất.
- Tên các kiểu xem cây hiện cả trên điện thoại.
- Người sinh quá lâu mà chưa ghi năm mất không còn bị tính là đang sống hơn trăm tuổi.
- Cây 3D luôn hiện trọn trong khung, thanh thời gian không bị khuất trên điện thoại.
- Cây chia sẻ qua liên kết không còn vẽ vợ hoặc chồng hai lần.
- Thanh toán gói Pro: chữ ký và giờ gửi sang VNPay theo đúng chuẩn; mỗi thanh toán chỉ tính một lần và phải đúng số tiền; gói hết hạn sau một năm; gia hạn sớm được cộng dồn.
- Khu mộ 3D ít mộ mở ra bằng góc nhìn qua cổng, mái cổng không còn che mộ và biển tên.
- Mất mạng thì hiện trang báo ngoại tuyến đầy đủ giao diện; trình duyệt không còn lưu trang riêng của dòng họ.
- Gợi ý quan hệ bằng AI không gọi được dịch vụ vì truyền đảo tên mô hình và địa chỉ API.

## [2.10.0] - 2026-12-27

Chi tiết: [báo cáo rà soát](docs/reports/2026-12-26-project-audit.md). Đọc [OPERATIONS.md](docs/OPERATIONS.md) trước khi nâng cấp.

### Bảo mật
- Kho ảnh MinIO không còn cho người lạ liệt kê tên tệp; chỉ mở được khi có link.
- Nâng Next.js 16.5, fastify, `@fastify/jwt`, sharp, axios và các thư viện khác để vá lỗ hổng đã công bố; `pnpm verify` chặn lỗ hổng mức cao trở lên.
- Không còn tin header `x-user-*` từ trình duyệt; API key quản trị yêu cầu super_admin.
- Mọi API và trang dashboard giới hạn theo dòng họ; mỗi dòng họ có link chia sẻ riêng (link chung cũ hết hiệu lực).
- Bot Telegram đăng ký mới có mã bí mật cho webhook; bot cũ cần đăng ký lại.
- Email nhắc giỗ, sinh nhật chỉ gồm sự kiện của dòng họ mình (trước đây gộp mọi dòng họ).
- "Đăng xuất thiết bị" thu hồi hẳn phiên; trước đây thiết bị vẫn tự gia hạn được đến 30 ngày.
- Địa chỉ máy chủ AI và webhook do người dùng nhập không còn gọi được vào mạng nội bộ. LiteLLM chạy nội bộ cần khai báo `TRUSTED_PRIVATE_HOSTS`.
- CodeQL chạy trên mỗi pull request và báo lỗi khi có lỗ hổng mức cao.
- Kho ảnh MinIO không phục vụ HTML/SVG như trang web.
- Giới hạn đăng nhập chỉ đếm lần sai mật khẩu, nên nhiều người dùng chung mạng không bị khóa nhầm.

### Thêm mới
- `pnpm verify`: chạy mọi kiểm thử trên máy, gồm bộ dò rò rỉ giữa hai dòng họ. Bỏ cấu hình Woodpecker.
- Người được mời tạo tài khoản và vào gia phả ngay từ link mời, không chờ duyệt.
- Gửi email lời mời tự động; thông báo đẩy qua Firebase HTTP v1.
- `backup.sh` và `restore.sh` chạy được với Docker Compose (`--compose`).
- API thêm, sửa, xóa sự kiện tùy chỉnh.
- Trình lập dòng họ tạo luôn thủy tổ và lời mời đã nhập.
- Bản sao lưu JSON có số điện thoại, nghề nghiệp, nơi ở.
- Sao lưu đầy đủ dạng ZIP gồm ảnh, chi/nhánh, sự kiện, mộ phần; phục hồi từ chính file đó.
- Khu mộ 3D, hồ sơ mộ và trang chăm sóc mộ: Thanh Minh, giỗ sắp tới, mộ cần thăm, thắp hương, ghi nhận chăm sóc, chỉ đường.
- Cây gia phả 3D, là cách xem thứ năm.
- Cây gia phả công khai cho khách ở `/gia-pha-cong-khai`.
- Chọn cha mẹ, vợ/chồng ngay khi thêm thành viên.
- Giới hạn tần suất cho API đọc (`API_READS_PER_MINUTE`).

### Thay đổi
- Menu gom thành nhóm, có tab cho các trang liên quan; giao diện riêng cho điện thoại, máy tính bảng và máy tính.
- Trang tổng quan, trang dòng họ và trang giới thiệu mới; chế độ tối trên mọi trang.
- Cấu hình nhắc nhở theo từng dòng họ, do quản trị dòng họ đặt.
- Bỏ `/api/notifications/send` và `/api/v1/notifications/send`; dùng `/api/cron/reminders`.
- Container tự chạy migration khi khởi động trên database cũ; Node.js 22.
- `docs/schema.sql` sinh từ `schema.prisma` và dựng được database mới.
- Container dừng thay vì xóa cột khi schema lệch (`DB_PUSH_ACCEPT_DATA_LOSS`).
- Phục hồi JSON chạy trong một giao dịch, chỉ thay dòng họ đang chọn, giữ ảnh của người còn trong file.
- Địa chỉ dòng họ mới không dấu; địa chỉ cũ có dấu vẫn dùng được.

### Sửa
- Khi có hơn 100 phiên đăng nhập, người dùng bị đăng xuất ngẫu nhiên. Sau khi nâng cấp, mọi người cần đăng nhập lại một lần.
- Bản biên dịch của `apps/api` không khởi động được.
- Thanh Minh tính theo tiết khí (4 hoặc 5/4), không còn theo một ngày âm lịch cố định.
- Lần đầu đăng nhập, trang tự tải lại và đưa người dùng về trang cũ.
- Liên kết của một dòng họ mở nhầm dữ liệu dòng họ đang chọn.
- Nút lấy vị trí GPS bị trình duyệt chặn.
- Ô tìm người trong liên kết gia phả mất con trỏ sau mỗi phím gõ.
- Dịch vụ API riêng (`apps/api`) không khởi động được.
- Cài mới không được vì image MinIO đã bị gỡ khỏi Docker Hub.
- Người cài đặt không vào được `/admin` trên máy chủ mới.
- Build Docker lỗi khi thiếu `JWT_SECRET`; container luôn báo unhealthy.
- Sao lưu bỏ sót kho ảnh `gallery`.
- Tắt nhắc nhở nhưng không có nút lưu.
- Họ tên, số điện thoại khi đăng ký bị bỏ mất; lỗi đăng nhập hiện tiếng Anh.
- Không chọn "ghi nhớ đăng nhập": mở tab mới làm mọi tab bị đăng xuất.
- Biên tập viên không đồng bộ được (`/api/v1/sync` trả lỗi 400).
- `updated_at` không đổi khi sửa, nên đồng bộ bỏ sót thay đổi.
- Lập dòng họ, lời mời, tạo người dùng, tùy chọn cá nhân, bảng tin, bản đồ, tử vi, nhắc giỗ.
- Danh sách thành viên và sự kiện cập nhật ngay sau khi thay đổi.
- Bố cục di động và trang quản trị, nhãn cho trình đọc màn hình, chuỗi dịch còn thiếu.

## [2.9.0] - 2026-08-21

### Thêm mới
- **Home cá nhân hóa (Dashboard theo session)** — Trang chủ sau đăng nhập tổng hợp dữ liệu thật từ các gia phả user tham gia; không còn nội dung marketing/ads; thẻ Ngày tốt/xấu (hoàng đạo/hắc đạo theo Can Chi) cho hôm nay + ngày mai và lưới liên kết nhanh tới các gia phả (DailyFortuneCard).
- **Menu overhaul + Mobile Sidebar** — Cấu hình menu dùng chung (components/navConfig.ts) là nguồn duy nhất cho desktop HeaderMenu và mobile sidebar; mobile có drawer trượt từ trái với FamilySelector, tìm kiếm, các nhóm menu, active highlight; thứ tự và phân nhóm nhất quán giữa desktop/mobile.
- **Thống kê gia phả nâng cao** — Thống kê theo năm/thập kỷ, nhóm huyết thống theo tổ tiên chung, độ tuổi chi tiết (0-10, 11-17, 18-30, 31-40 độc thân, >70), thành viên cô lập, thiếu năm sinh.
- **Trang cặp đôi** — /dashboard/couples/[pairId]: con cháu (BFS), con trực tiếp, con đầu, người sống/đã mất, tuổi thọ, quê quán, mộ phần, xuất PDF nhánh của cặp đôi.
- **Fix lịch âm tháng nhuận** — 14/05/1993 trước đây hiển thị "tháng -3"; nay trả lunarMonth=3 + isLeapMonth=true (UI: "Tháng 3 nhuận"); regression test round-trip solar↔lunar.

### Sửa
- Fix DB adapter orderBy: giữ plain snake_case cho các cột không @map (full_name, birth_year...) — lỗi "Unknown argument fullName" trên trang cặp đôi.
- Fix query camelCase trong graves/tributes/cemeteries (graveId, createdAt).
- Fix lỗi slug trùng [id]/[graveId] trong API graves.
## [2.8.3] - 2026-08-21

### Thêm mới
- **Nghĩa trang (Cemetery)** — Bảng cemeteries: tên, địa chỉ, GPS, hình ảnh, người quản lý, mô tả; hiển thị trong trang tưởng niệm; API GET/POST/DELETE /api/v1/cemeteries.
- **Tưởng nhớ online (Grave Tributes)** — Thắp hương/nến, tặng hoa, lời thăm hỏi trên trang mộ online; chỉ hiển thị cho người ĐÃ MẤT — sinh phần (lăng chuẩn bị) bỏ trống, không tương tác.
- **Bia mộ 3D** — Mô phỏng 3D bằng CSS ghép thông tin thật: tên, năm sinh-mất, chữ bia, màu theo giới tính, badge LANG SINH PHAN.
- **Kích thước/hình dạng/chữ bia mộ** — grave_size, grave_shape, headstone_text (migration v2.8.2) hiển thị ở trang mộ chi tiết + trang tưởng niệm.
- **Gia đình gợi ý** — Trang thành viên hiển thị gọn cha mẹ, anh chị em ruột, con cái.
- **Can Chi nam** — Hiển thị Can Chi (1981 = Tan Dau) trong thông tin thành viên + dòng thời gian.
- **Giỗ đầy đủ** — Card giỗ hiển thị năm sinh-nam mat + tuoi tho; sửa lỗi giỗ hiển thị 2 lan.
- **Sự kiện lặp lại** — Tao mo Thanh Minh, Ram thang Gieng/Bay/Muoi trong danh sách sự kiện.
- **Timeline marriages** — Sự kiện kết hôn + Can Chi nam trong dòng thời gian.
- **Ẩn khung trống** — Thông tin liên hệ chỉ hiển thị khi có dữ liệu.

### Sửa
- Fix lỗi slug trùng [id]/[graveId] trong API graves (route tributes).
- Fix GPS mở bản đồ zoom tối đa (map=19).

## [2.4.1] - 2026-08-01

### Thêm mới
- **Profile Menu Redesign** — Gộp Theme Toggle, AI Assistant, Language Switcher và Family Selector (mobile) vào một HeaderMenu đơn nhất; Framer Motion animation + focus trap/Escape/Tab handling.
- **Mobile Family Switcher + Language** — FamilySelector xuất hiện trong DashboardOverflowMenu ở mobile, còn LanguageSwitcher giữ trong HeaderMenu để các tuỳ chọn tài khoản ở cùng một nơi.
- **Compact Mobile Member Filters** — DashboardMemberList thêm nút "Bộ lọc" (lg:hidden) bật/tắt panel nâng cao, badge hiển thị số bộ lọc đang active, nút Reset hiển thị rõ ràng.

### Thay đổi
- **TopNav Simplified** — Loại bỏ Theme/AI/Language/Switcher duplicate khỏi TopNav desktop; giữ BrandLogo, desktop FamilySelector, GlobalSearch/AdvancedSearch, DashboardOverflowMenu, HeaderMenu.
- **AI Chat Modal State Centralized** — Modal AIChatModal chỉ mount một lần ở TopNav, tránh double-mount.
- **HeaderMenu Accessibility** — Focus trap, Escape close, Tab cycling, ARIA roles đúng chuẩn WCAG.

### Kiểm thử
- **Unit Tests** — 5 test HeaderMenu (theme toggle, AI assistant, language switcher, family selector sm:hidden, divider), 2 test DashboardMemberList mobile filter toggle + badge count từ URL params.
- **Contract Test** — HeaderAccessibility test đảm bảo HeaderMenu chứa LanguageSwitcher/useTheme/onOpenAiChat, TopNav không.
- **E2E Coverage** — Dark mode/language tests mở profile trước; test mobile filter tại viewport 375x812.

## [2.4.0] - 2026-07-17

### Thêm mới
- **Grave Marker OCR (C5)** — Admin/editor có thể trích xuất bản nháp tên, ngày sinh/mất và vị trí từ ảnh bia mộ bằng Google Vision hoặc Tesseract cục bộ.
- **OCR theo từng gia phả** — Cấu hình provider Google Vision được mã hóa, không trả về API key; Tesseract hoạt động cục bộ, không tự động gửi ảnh lên dịch vụ cloud.
- **Luồng duyệt OCR an toàn** — Kết quả chỉ là bản nháp có thể chỉnh sửa; người dùng phải xác nhận rõ ràng trước khi áp dụng vào hồ sơ hoặc mộ phần.
- **Xuất gia phả truyền thống PDF** — Bổ sung layout dạng cây cho bản in gia phả.

### Thay đổi
- **Auth self-hosted** — Refresh token được hash, luân chuyển và thu hồi an toàn; schema Prisma và migration được đồng bộ.
- **Import/ảnh theo tenant** — JSON import, remap quan hệ và batch photo upload được giới hạn theo gia phả đang hoạt động.
- **API và nhánh gia phả** — Chuẩn hóa API response, tăng regression coverage và giữ metadata màu/icon chi nhánh ở dashboard/cây công khai.
- **Deployment** — Cập nhật Docker OCR assets, CI/CD, Caddy, tài liệu triển khai, backup và restore cho production.

### Bảo mật
- Nâng `@aws-sdk/client-s3` lên `3.1089.0`, loại bỏ chuỗi phụ thuộc XML dễ tổn thương cũ.
- Pin `picomatch@4.0.4`, `form-data@4.0.6` và `ws@8.21.0` qua pnpm overrides để xử lý các advisory high có đường đi runtime/tooling.
- Nâng Fastify ecosystem và bcrypt ở service API; duy trì kiểm tra quyền theo gia phả cho OCR, import và upload.

### Kiểm thử
- `pnpm audit`: **0 critical, 0 high**; còn 11 moderate và 6 low từ dependency upstream cần theo dõi.
- Bộ test có **72 suites / 830 tests** pass; lint và TypeScript strict không lỗi.

---

## [2.3.0] - 2026-07-15

### Bảo mật & Production Hardening (Phase 2C — Track A)
- **A1: ESLint** — Đã clean, 0 warnings (max-warnings=0 enforcement)
- **A2: CORS + Rate Limiting** — Tất cả 35+ API routes có CORS headers; thêm rate limiting cho 10 endpoints công khai (provinces, communes, calendar, fengshui)
- **A2: Bug fix** — Loại bỏ duplicate code trong `notifications/send` (1007→510 dòng) và `notifications/tokens` (388→199 dòng)
- **A3: refresh_tokens** — Migrate auth flow từ `auth_sessions` sang `refresh_tokens` (bcrypt hash, revoke thay delete, tracking ip/user_agent). Migration SQL: `docs/migrations/v2.6.0_refresh_tokens.sql`
- **A4: CI/CD** — Redesign GitHub Actions: 6 jobs song song (lint, typecheck, test+postgres, build, audit, e2e). Docker build multi-platform (amd64/arm64) + push GHCR + Docker Hub
- **A5: Backup/Restore** — Enhance `backup.sh` (DB + MinIO, dual-mode Supabase/Docker, retention count+days). Rewrite `restore.sh` (full/db/minio, --dry-run, --yes). Thêm `schedule-backup.sh` cron wrapper
- **A6: Test Coverage** — Đạt **80.42% lines** (target 80%). Thêm ~80 tests mới cho `local-auth`, `middleware`, `kinship`, `storage`, `db`, `redis`, `prisma-adapter`. Tổng **634 tests pass**

### Deployment
- **docker-compose.yml** — Thêm Redis service (token revocation), healthchecks cho tất cả services
- **.env.production.example** — Template env production với secure defaults + hướng dẫn Supabase cloud mode
- **docs/DEPLOYMENT.md** — Canonical production deployment guide (self-hosted Docker + Supabase cloud)

### Kỹ thuật
- **634 tests** — Tất cả pass, coverage 80.42% lines
- **0 ESLint warnings** — Strict enforcement
- **Redis integration** — Token blacklist cho logout (revocation thay vì delete)

---

## [2.2.0] - 2026-06-01

### Thêm mới — Admin Dashboard (Plan A)
- **Admin Dashboard overhaul** — Stat cards với active users, families, AI quota, reminders status
- **Analytics page** — Recharts bar/line/pie/area charts cho AI usage 30 ngày, user growth, reminder status
- **User Management** — Approve/block/set-role, filter tabs (all/pending/blocked), create user modal
- **Family Management** — Status filter, template toggle, force delete
- **Bot Management** — Failure count, retry action, active/inactive toggle
- **Subscriptions page** — Reset history tracking, AI usage quota per subscription
- **Analytics API** — Grouping helpers (groupByDay, groupByMonth) + API route

### Thêm mới — Kinship Terms Editor (Plan B)
- **Kinship terms DB** — Bảng `kinship_terms` với UNIQUE(region, term_key), 21 seed terms mặc định
- **Region columns** — `kinship_region` trên families (default 'bac') và user_preferences (nullable)
- **RLS policies** — Admin CRUD, authenticated user SELECT
- **Prisma model** — `KinshipTerm` với @@unique([region, termKey])
- **Core library** — `resolveKinshipRegion()`, `getKinshipTerms()` (cached 1h)
- **computeKinship termsMap** — Optional param cho phép override xưng hô theo vùng
- **Admin UI** — Trang `/admin/kinship-terms` với tabs Bắc/Trung/Nam, inline edit, reset button

### Thêm mới — Admin Units (Plan C)
- **Provinces/Communes DB** — 2-tier model (tỉnh → xã/phường, bỏ huyện theo cải cách 2025)
- **Prisma models** — `Province` + `Commune` với relations đến `Person`
- **API routes** — `/api/v1/provinces` và `/api/v1/communes` với 24h cache, CORS
- **Seed script** — `scripts/seed-admin-units.ts` fetch từ provinces.open-api.vn
- **LocationPicker** — Cascading province/commune selects với type prefix (Phường/Xã/Thị trấn)
- **FamilyDistributionMap** — Leaflet map với circle markers sized by member count per province
- **Admin units UI** — Expandable tree, add/edit/delete commune, import from API

### Thêm mới — Lunar Calendar (Plan D)
- **Lunar calendar lib** — `lib/calendar/lunar.ts`: solarToLunar, lunarToSolar, getAnniversarySolarDate, formatLunarDisplay
- **Lunar year columns** — `lunar_birth_year`, `lunar_death_year`, leap-month flags on persons table
- **DateInput component** — Dual-mode solar/lunar input với auto-conversion, Can Chi display
- **LunarDateDisplay component** — Server component hiển thị âm lịch + Can Chi
- **Cron reminders** — Sử dụng stored lunar death dates cho tính toán giỗ hàng năm
- **GanZhi Vietnamese** — Tự động dịch Can Chi từ Hán (甲申) sang Việt (Giáp Thân)

### Kỹ thuật
- **377 tests** — Tất cả đều pass, tăng 90+ tests từ v1.9.5
- **0 TypeScript errors** — Duy trì strict mode, zero errors
- **CSS module declarations** — Hỗ trợ import leaflet CSS trong TypeScript
- **DB adapter fixes** — `.execute()` pattern cho DatabaseAdapter insert/update/delete/upsert
- **revalidateTag API** — Next.js 16 tương thích với options parameter

---

## [1.9.5] - 2026-03-29

### Thêm mới (Phase 5 & 6)
- **SVG export** — Xuất sơ đồ gia phả dạng SVG chất lượng cao cho in ấn
- **Prisma model** — Cập nhật Prisma schema đồng bộ với DB, resolve PrismaAdapter module loading cho Turbopack
- **Stats aggregation** — API thống kê tổng hợp, tối ưu hiệu năng truy vấn
- **Notification log API** — Endpoint theo dõi lịch sử thông báo đã gửi
- **Photo tags** — Gắn thẻ thành viên trong ảnh gia phả
- **Cemetery autocomplete** — Tìm kiếm nghĩa trang gợi ý tự động trên bản đồ mộ phần
- **Tree O(n)** — Tối ưu thuật toán render sơ đồ cây xuống O(n)
- **ResizeObserver** — Fix memory leak khi resize sơ đồ cây

### Sửa lỗi (Audit)
- **Auth bypass** — Sửa lỗi cross-domain login, dùng relative URL cho API client
- **Schema sync** — Loại bỏ cột không tồn tại khỏi profiles query trong login route
- **Missing types** — Bổ sung TypeScript types thiếu cho notification và export
- **Supabase dependency** — Loại bỏ dependency Supabase khỏi UserProvider context

### Bảo mật
- Sửa lỗi auth bypass khi gọi API cross-domain
- Đồng bộ schema query với database thực tế

---

## [1.9.4] - 2026-03-25

### Thêm mới (Phase 1–4)

#### Phase 1: Security & Data
- **Backup/Restore** — Script `backup.sh` và `restore.sh` (pg_dump + S3)
- **Zalo fix** — Sửa lỗi xác thực webhook Zalo OA
- **Avatar cleanup** — Tự động dọn avatar cũ khi upload mới (giải phóng storage)

#### Phase 2: Export v2.0
- **Export v2.0** — Hỗ trợ JSON, CSV, GEDCOM 7.0, PDF, SVG
- **40+ fields** — Xuất đầy đủ thông tin cá nhân, mộ phần, sự kiện
- **GEDCOM 8 tags** — Hỗ trợ các tag GEDCOM mở rộng cho mộ phần và sinh phần

#### Phase 3: Core Features
- **Kinship 7 loại** — Mở rộng tính danh xưng: parent, step_parent, sibling, half_sibling, godparent, spouse, child
- **Sinh phần** — Quản lý mộ chuẩn bị sẵn cho người còn sống
- **Grave DELETE** — API xóa mộ phần
- **Lunar picker** — Bộ chọn ngày âm lịch cải tiến
- **Tuổi mụ** — Hiển thị tuổi truyền thống Việt Nam

#### Phase 4: Bot & Notifications
- **Telegram CRUD** — Bot Telegram hỗ trợ thêm/sửa/xóa/xem thành viên
- **Push multi-channel** — Thông báo đa kênh: Email (Resend), Telegram, Firebase push
- **Cron job** — Vercel cron gửi email nhắc nhở hàng ngày (giỗ, sinh nhật, sự kiện)
- **Invitation email** — Gửi email mời thành viên tham gia gia phả

### Sửa lỗi
- Sửa lỗi Zalo webhook HMAC validation
- Fix avatar storage leak khi upload nhiều lần

### Hạ tầng
- Migrate notifications/send sang DatabaseAdapter (bỏ dependency Supabase trực tiếp)
- Thêm script backup/restore vào `scripts/`
- **SaaS model** — Trang marketing với bảng giá Free/Pro
- **Bản đồ mộ phần** — Marker mã màu theo trạng thái, GPS coordinates

---

## [1.7.0-rc.1] - 2026-03-11

### Bảo mật
- **Phân quyền export** — Chỉ admin/editor mới được xuất JSON gia phả
- **Content-Security-Policy** — Thêm CSP header vào tất cả responses
- **Fix filter injection** — Relationships: thay `.or()` string interpolation bằng 2 query `.eq()` riêng
- **Cảnh báo Zalo secret** — Log warning rõ ràng khi `ZALO_OA_SECRET` chưa cấu hình

### Sửa lỗi
- **Export BFS** — Spouse được đưa vào queue để duyệt con chung, giới hạn 10k node
- **Auth header export** — Dùng `apiClient` thay `fetch` thô để tự gắn Bearer token
- **URL memory leak** — `URL.revokeObjectURL` trong `finally` block
- **Bộ lọc "Ẩn nữ"** — Bỏ check tự reset `hideDau`/`hideRes` về false
- **Năm sinh validation** — Dùng `Number()` + validate range thay `parseInt()`

### Kiểm thử
- Thêm 20 test cases cho `treeHelpers.ts` — 100% pass
- Tổng: 238 tests (233 pass, 5 lỗi pre-existing trong DB mock và Email i18n)

---

## [1.7.0-beta.1] - 2026-03-10

### Thêm mới
- **Nhập ngày âm lịch** cho ngày sinh và ngày mất (#13)
- **Trang tra cứu danh xưng công khai** không cần đăng nhập (#31)
- **Liên kết người dùng với thành viên** gia phả, gốc hiển thị mặc định (#21)
- **Export nhánh gia phả** dạng JSON — hỗ trợ export tất cả hoặc subtree (#14)
- **Nhãn thế hệ (Đời X)** hiển thị bên trái sơ đồ cây (#25)
- **Auto xoay dọc tên** cho thế hệ >= 4 trong chế độ tối giản (#30)
- **API endpoint** `/api/v1/export`, `/api/v1/me`, `/api/v1/persons`, `/api/v1/persons/[id]`
- **Cải thiện nhóm gia đình** — hiển thị vợ/chồng trong group header (#19)
- **Cải thiện diễn giải quan hệ** — thêm mô tả đường đi chi tiết (#2)

### Sửa lỗi
- **Sắp xếp vợ cả/vợ thứ** — PATCH marriage_order qua API (#26)
- **Tên dài bị cắt** trong sơ đồ cây — tăng width card, line-clamp-3 (#20)
- **Danh xưng sai** cho con cháu bàng hệ — luôn dùng "Cháu" (#15, #29)
- **Ẩn nữ** tự động ẩn luôn dâu rể để chỉ hiện nam (đinh) (#12)
- **Default sort** danh sách thành viên theo thế hệ thay vì ngày cập nhật (#3)
- **Auto-fill generation** (+1 từ cha) khi thêm con (#11)
- **Mindmap** đã sort thống nhất với sơ đồ cây (birth_order, birth_year) (#28)

### Bảo mật
- Đồng bộ Prisma schema với Supabase DB thực tế (UUID, field names, table mappings)
- PrismaClient singleton pattern tránh connection pool exhaustion
- 10+ lỗ hổng bảo mật được vá (XSS, injection, race condition)
- JWT validation trong middleware và route guards

### Hạ tầng
- CI/CD: CodeQL, ESLint, pnpm workflow
- Prisma `directUrl` cho serverless/migration

## Chiến lược phiên bản

- **`main`** — Nhánh phát triển chính, deploy tự động lên Vercel
- **Tags** — Sử dụng semantic versioning: `v1.7.0-beta.1`, `v1.7.0`, `v2.0.0`
- **Database migrations** — Lưu trong `docs/migrations/`, cần chạy thủ công khi nâng cấp
- **Breaking changes** — Sẽ được đánh dấu rõ trong changelog với hướng dẫn migration

### Quy trình nâng cấp

1. Backup database trước khi nâng cấp
2. Pull code mới: `git pull origin main`
3. Cài dependencies: `pnpm install`
4. Chạy migrations (nếu có): xem `docs/migrations/`
5. Generate Prisma client: `cd apps/api && npx prisma generate`
6. Build: `pnpm build`
7. Deploy
