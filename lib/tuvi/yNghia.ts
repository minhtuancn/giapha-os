// What the parts of a chart stand for, in the words of the Vietnamese books.

export const Y_NGHIA_CUNG: Record<string, string> = {
  'Mệnh': 'Tính cách, năng lực bẩm sinh và nét chung của cả đời.',
  'Phụ Mẫu': 'Cha mẹ, sự che chở và duyên với bề trên.',
  'Phúc Đức': 'Phúc ấm tổ tiên, mồ mả, họ hàng và đời sống tinh thần.',
  'Điền Trạch': 'Nhà cửa, đất đai và tài sản thừa kế.',
  'Quan Lộc': 'Công việc, học hành và địa vị.',
  'Nô Bộc': 'Bạn bè, đồng nghiệp và người giúp việc.',
  'Thiên Di': 'Đi xa, giao tiếp và cách người ngoài nhìn mình.',
  'Tật Ách': 'Sức khỏe, bệnh tật và tai ách.',
  'Tài Bạch': 'Tiền bạc, cách kiếm và cách giữ tiền.',
  'Tử Tức': 'Con cái, số con và duyên với con.',
  'Phu Thê': 'Hôn nhân, người bạn đời.',
  'Huynh Đệ': 'Anh chị em và tình cảm ruột thịt.',
}

export const Y_NGHIA_SAO: Record<string, string> = {
  'Tử Vi': 'Sao đứng đầu: đĩnh đạc, có tài lãnh đạo, trọng danh dự.',
  'Liêm Trinh': 'Thẳng thắn, liêm khiết, nóng tính; hợp việc cần kỷ luật.',
  'Thiên Đồng': 'Hiền hậu, vui vẻ, dễ thay đổi, hay được phúc che chở.',
  'Vũ Khúc': 'Cương quyết, giỏi quản lý tiền bạc, có phần cô độc.',
  'Thái Dương': 'Tượng trưng cho cha, chồng: rộng rãi, chính trực, trọng danh tiếng.',
  'Thiên Cơ': 'Khéo léo, nhiều mưu trí, thích học hỏi, hay lo nghĩ.',
  'Thiên Phủ': 'Kho trời: ôn hòa, cẩn thận, giỏi gìn giữ của cải.',
  'Thái Âm': 'Tượng trưng cho mẹ, vợ và nhà đất: dịu dàng, tinh tế, giàu tình cảm.',
  'Tham Lang': 'Nhiều ham muốn, hoạt bát, giao thiệp rộng, có năng khiếu.',
  'Cự Môn': 'Giỏi ăn nói, hay phân tích, dễ gặp thị phi vì lời nói.',
  'Thiên Tướng': 'Đường hoàng, thích giúp người, coi trọng sự công bằng.',
  'Thiên Lương': 'Hiền lành, sống lâu, hay che chở, hợp nghề thầy.',
  'Thất Sát': 'Mạnh mẽ, dám làm, cuộc đời nhiều thăng trầm.',
  'Phá Quân': 'Thích đổi mới, phá cũ dựng mới, tính khí mạnh.',
  'Hóa Lộc': 'Thêm tài lộc và cơ hội.',
  'Hóa Quyền': 'Thêm quyền hành và sự quyết đoán.',
  'Hóa Khoa': 'Thêm danh tiếng, học vấn, giải bớt điều xấu.',
  'Hóa Kỵ': 'Gây trở ngại, hiểu lầm; việc ở cung này cần cẩn thận.',
}

export const DO_SANG: Record<string, string> = { M: 'miếu', V: 'vượng', Đ: 'đắc', B: 'bình', H: 'hãm' }

const SAO_XAU = new Set([
  'Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp', 'Hóa Kỵ', 'Thiên Hình', 'Thiên Không', 'Kiếp Sát', 'Đại Hao', 'Tiểu Hao',
  'Tang Môn', 'Bạch Hổ', 'Thiên Khốc', 'Thiên Hư', 'Phá Toái', 'Cô Thần', 'Quả Tú', 'Bệnh Phù', 'Phục Binh', 'Quan Phủ', 'Quan Phù', 'Tử Phù', 'Trực Phù',
  'Điếu Khách', 'Tuế Phá', 'Thiên La', 'Địa Võng', 'Thiên Thương', 'Thiên Sứ', 'Lưu Hà', 'Phi Liêm', 'Thiên Riêu', 'Suy', 'Bệnh', 'Tử', 'Mộ', 'Tuyệt',
])
/** Stars that weigh a palace down. */
export const laSaoXau = (ten: string) => SAO_XAU.has(ten)
