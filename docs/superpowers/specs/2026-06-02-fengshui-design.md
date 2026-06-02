# Bát Trạch & La Bàn Phong Thủy — Design Spec

## Overview

Module Bát Trạch (8 hướng tốt/xấu dựa trên Cung Phi) và La bàn phong thủy (24 sơn, 360°) tích hợp với hệ thống mộ phần.

## Architecture

```
lib/fengshui/
├── index.ts
├── types.ts               # CungPhi, BatTrachDirection, etc.
├── batTrach.ts             # Cung Phi calculation + 8 hướng
├── laBan.ts                # 24 sơn + direction/degree utils

components/fengshui/
├── BatTrachPanel.tsx       # Tra cứu Cung Phi + hướng
├── LaBanSVG.tsx            # La bàn SVG tương tác (đẹp)
└── HuongMoInfo.tsx         # Hướng mộ (tích hợp GraveSection)

app/dashboard/fengshui/page.tsx

app/api/v1/fengshui/
├── bat-trach/route.ts
├── huong/route.ts
└── cung-phi/route.ts
```

## Reuse

- `THIEN_CAN`, `DIA_CHI` from `lib/tuvi/constants`
- `ngayThangNamCanChi` from `lib/tuvi/amduong`
- Grave schema from existing `grave_records` table

## Algorithms

### Cung Phi (batTrach.ts)

Tính Cung Phi (Bát Quái) từ năm sinh:

```typescript
// Bát Quái mapping: 1=Khảm, 2=Khôn, 3=Chấn, 4=Tốn, 5=Cấn(trung cung),
// 6=Càn, 7=Đoài, 8=Cấn, 9=Ly
// Cung Phi = (yearSum % 9) adjusted by gender
function tinhCungPhi(namSinh: number, gioiTinh: 'nam' | 'nữ'): number {
  const sum = namSinh.toString().split('').reduce((a, b) => a + parseInt(b), 0)
  const remainder = sum % 9
  if (gioiTinh === 'nam') {
    const cp = 11 - remainder
    return cp > 9 ? cp - 9 : cp
  } else {
    const cp = 4 + remainder
    return cp > 9 ? cp - 9 : cp
  }
}
// Nam: 1(Khảm), 2(Khôn), 3(Chấn), 4(Tốn), 5(Cấn), 6(Càn), 7(Đoài), 8(Cấn), 9(Ly)
// Nữ: (4 + sum%9) % 9
```

### Đông/Tây tứ mệnh

- **Đông tứ mệnh:** Khảm(1), Ly(9), Chấn(3), Tốn(4)
- **Tây tứ mệnh:** Càn(6), Khôn(2), Cấn(8), Đoài(7)

### 8 hướng Bát Trạch

Mỗi Cung Phi có 8 hướng — 4 tốt, 4 xấu:

```
Cung Phi = 1 (Khảm):
  Sinh Khí: Đông Nam (4)  → điểm 8
  Thiên Y:   Đông (3)      → điểm 6
  Diên Niên: Nam (9)       → điểm 4
  Phục Vị:   Bắc (1)       → điểm 2
  Tuyệt Mệnh: Tây Bắc (6)
  Ngũ Quỷ:   Đông Bắc (8)
  Lục Sát:   Tây (7)
  Họa Hại:   Tây Nam (2)
```

Mapping đầy đủ cho 9 Cung Phi (dạng lookup table).

### 24 Sơn (laBan.ts)

24 sơn = 8 hướng chính × 3 sơn mỗi hướng:
- Bắc: Nhâm(337.5-352.5°), Tý(352.5-7.5°), Quý(7.5-22.5°)
- Đông Bắc: Sửu(22.5-37.5°), Cấn(37.5-52.5°), Dần(52.5-67.5°)
- Đông: Giáp(67.5-82.5°), Mão(82.5-97.5°), Ất(97.5-112.5°)
- Đông Nam: Thìn(112.5-127.5°), Tốn(127.5-142.5°), Tỵ(142.5-157.5°)
- Nam: Bính(157.5-172.5°), Ngọ(172.5-187.5°), Đinh(187.5-202.5°)
- Tây Nam: Mùi(202.5-217.5°), Khôn(217.5-232.5°), Thân(232.5-247.5°)
- Tây: Canh(247.5-262.5°), Dậu(262.5-277.5°), Tân(277.5-292.5°)
- Tây Bắc: Tuất(292.5-307.5°), Càn(307.5-322.5°), Hợi(322.5-337.5°)

### La bàn SVG

- Nhiều vòng tròn đồng tâm (SVG `<g>` với transform)
- Vòng ngoài: 8 hướng chính (Bắc, Đông, Nam, Tây...)
- Vòng giữa: 24 sơn với chữ
- Vòng trong: Bát Quái
- Kim chỉ nam: đường thẳng quay theo degree nhập
- Màu sắc: vintage gold/brown palette
- Tương tác: kéo xoay (SVG transform), click chọn hướng

## API

### GET /api/v1/fengshui/bat-trach?namSinh=1990&gioiTinh=nam

```json
{
  "namSinh": 1990,
  "cungPhi": { "id": 6, "ten": "Càn", "nhom": "Tây tứ mệnh" },
  "huongTot": [
    { "huong": "Tây", "sao": "Sinh Khí", "diem": 8 },
    { "huong": "Đông Bắc", "sao": "Thiên Y", "diem": 6 },
    { "huong": "Tây Nam", "sao": "Diên Niên", "diem": 4 },
    { "huong": "Tây Bắc", "sao": "Phục Vị", "diem": 2 }
  ],
  "huongXau": [
    { "huong": "Bắc", "sao": "Tuyệt Mệnh" },
    ...
  ]
}
```

### GET /api/v1/fengshui/huong?degree=135

```json
{
  "degree": 135,
  "son24": "Tốn",
  "huongChinh": "Đông Nam",
  "batQuai": "Tốn"
}
```

## Database

Thêm cột `huong_mo_degree` vào `grave_records` để lưu hướng mộ (0-360°). Không cần bảng mới.
