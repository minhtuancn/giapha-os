# Chọn Ngày Tốt — Design Spec

## Overview

Module tra cứu ngày tốt, giờ hoàng đạo, tuổi hợp/xung và ngũ hành tương sinh/tương khắc. Tích hợp với hệ thống lịch âm dương đã có.

## Architecture

```
lib/calendar/auspicious/
├── index.ts
├── types.ts
├── gioHoangDao.ts       # A. Giờ Hoàng Đạo / Hắc Đạo
├── ngayTot.ts           # B. Ngày tốt cho từng việc
├── tuoiHop.ts           # C. Tuổi hợp / xung
└── nguHanh.ts           # D. Ngũ Hành + tương sinh/tương khắc

app/api/v1/calendar/
├── hoang-dao/route.ts   # GET ?date= → giờ hoàng đạo trong ngày
├── ngay-tot/route.ts    # GET ?date=&event= → đánh giá ngày
├── tuoi-hop/route.ts    # GET ?chi1=&chi2= → hợp/xung
└── ngu-hanh/route.ts    # GET ?year1=&year2= → sinh/khắc

components/calendar/
├── GioHoangDao.tsx
├── NgayTotCalendar.tsx
├── TuoiHopPanel.tsx
└── NguHanhPanel.tsx

app/dashboard/calendar/
└── page.tsx
```

## Reuse from Tử Vi

- `THIEN_CAN`, `DIA_CHI` from `lib/tuvi/constants`
- `dichCung` from `lib/tuvi/amduong`
- `nguHanhNapAm`, `nguHanh`, `sinhKhac` from `lib/tuvi/amduong`
- `canChiNgay`, `ngayThangNamCanChi` from `lib/tuvi/amduong`

## Algorithms

### A. Giờ Hoàng Đạo (gioHoangDao.ts)

Dựa trên **Lục Diệu** (6 cặp sao trực trong ngày):

- Can ngày Giáp/Kỷ → Đại An (1), Tốc Hỷ (8)
- Can ngày Ất/Canh → Xích Khẩu (3), Tiểu Cát (10)
- Can ngày Bính/Tân → Lưu Niên (6), Không Vong (12)
- Can ngày Đinh/Nhâm → Tiểu Cát (9), Xích Khẩu (5)
- Can ngày Mậu/Quý → Không Vong (7), Đại An (2)

Mỗi cặp: vị trí đầu là giờ Hoàng Đạo đầu tiên, đếm thuận/ngịch theo **Dương/Ngày → 6 giờ Hoàng Đạo** (các vị trí chẵn: 2,4,6,8,10,12) và **6 giờ Hắc Đạo** (vị trí lẻ: 1,3,5,7,9,11).

### B. Ngày tốt cho việc (ngayTot.ts)

Đánh giá dựa trên:
1. **Trực (12 sao Kiến Trừ):** Mỗi Trực tốt/không tốt cho từng loại việc
2. **Ngày Hoàng Đạo:** Điểm cộng cho ngày có nhiều giờ Hoàng Đạo
3. **Trực Bội Tinh:** Modifier cho từng ngày

Mapping Trực → việc tốt:
- **Kiến:** Tốt cho khai trương, xuất hành
- **Trừ:** Tốt cho tẩy uế, cắt may
- **Mãn:** Tốt cho nhập trạch, cưới hỏi
- **Bình:** Tốt cho xây tường, đắp nền
- **Định:** Tốt cho an táng, khai trương
- **Chấp:** Tốt cho cưới hỏi, nhập trạch
- **Phá:** Xấu (trừ phá dỡ, đào ao)
- **Nguy:** Xấu (trừ an táng)
- **Thành:** Tốt cho khai trương, giao dịch
- **Thu:** Tốt cho an táng, cải táng
- **Khai:** Tốt cho xuất hành, cưới hỏi
- **Bế:** Xấu (trừ an táng)

### C. Tuổi hợp / xung (tuoiHop.ts)

- **Tam hợp:** `[[1,5,9],[3,7,11],[4,8,12],[2,6,10]]` (Thân-Tý-Thìn, Dần-Ngọ-Tuất, Tỵ-Dậu-Sửu, Hợi-Mão-Mùi)
- **Lục hợp:** `[[1,2],[3,12],[4,11],[5,10],[6,9],[7,8]]` (Tý-Sửu, Dần-Hợi, Mão-Tuất, Thìn-Dậu, Tỵ-Thân, Ngọ-Mùi)
- **Tứ hành xung:** `[[1,7,4,10],[3,9,6,12],[5,11,2,8]]`
- **Lục xung:** `[[1,7],[2,8],[3,9],[4,10],[5,11],[6,12]]`
- **Tương hình:** `[[3,6],[6,9],[2,8,11]]`

### D. Ngũ Hành (nguHanh.ts)

- **Tra mệnh:** `nguHanhNapAm(chiNam, canNam)` → Kim/Mộc/Thủy/Hỏa/Thổ
- **Sinh/Khắc:** `sinhKhac(id1, id2)` → 0(hòa)/1(sinh)/-1(khắc)/1j(khắc ngược)/-1j(sinh ngược)
- **Màu sắc hợp:** Kim=trắng,xám, Mộc=xanh lá, Thủy=đen,xanh dương, Hỏa=đỏ,cam, Thổ=vàng,nâu
- **Hướng hợp:** Kim=Tây,Tây Bắc, Mộc=Đông,Đông Nam, Thủy=Bắc, Hỏa=Nam, Thổ=Trung Tâm,Đông Bắc,Tây Nam

## API Design

### GET /api/v1/calendar/hoang-dao?date=2026-06-02

```json
{
  "date": "2026-06-02",
  "canNgay": "Canh",
  "chiNgay": "Thân",
  "hoangDao": [
    { "gio": "Tý (23-1)", "sao": "Đại An", "tot": true },
    { "gio": "Sửu (1-3)", "sao": "Lưu Niên", "tot": false }
  ],
  "hoangDaoCount": 6,
  "hacDaoCount": 6
}
```

### GET /api/v1/calendar/ngay-tot?date=2026-06-02

```json
{
  "date": "2026-06-02",
  "truc": "Thành",
  "danhGia": {
    "cưới hỏi": 5,
    "xây nhà": 3,
    "an táng": 4,
    "cải táng": 5,
    "khai trương": 5,
    "xuất hành": 4
  },
  "nhanXet": "Ngày Thành, tốt cho khai trương, giao dịch"
}
```

### GET /api/v1/calendar/tuoi-hop?chi1=1&chi2=7

```json
{
  "chi1": { "id": 1, "ten": "Tý" },
  "chi2": { "id": 7, "ten": "Ngọ" },
  "quanHe": ["lục xung"],
  "ketLuan": "Xung khắc"
}
```

### GET /api/v1/calendar/ngu-hanh?nam1=1990&nam2=1995

```json
{
  "nam1": { "nam": 1990, "canChi": "Canh Ngọ", "menh": "Lộ Bàng Thổ" },
  "nam2": { "nam": 1995, "canChi": "Ất Hợi", "menh": "Sơn Đầu Hỏa" },
  "quanHe": "Hỏa sinh Thổ",
  "ketLuan": "Tương sinh"
}
```

## UI Flow

1. **Dashboard page:** Hiển thị lịch tháng (dương lịch) với màu đánh giá ngày tốt/xấu
2. **Click vào ngày:** Popup hiển thị giờ hoàng đạo + đánh giá chi tiết
3. **Tab phụ:** Tuổi hợp, Ngũ Hành — form nhập thông tin
4. **Tích hợp với member:** Khi xem member, tự động tính tuổi hợp với người đang xem

## Database

Không cần bảng mới — tất cả đều tính toán real-time dựa trên thuật toán (không cần cache).
