# Tử Vi Lá Số Module — Design Spec

## Overview

Port the Python library `doanguyen/lasotuvi` (44★) to TypeScript and integrate into Gia Phả OS as a first-class module. Supports full star placement (an sao), AI-powered interpretation (luận giải), compatibility comparison, and traditional 4×3 grid rendering.

## Architecture

### Directory Structure

```
lib/tuvi/
├── index.ts                # Public API
├── types.ts                # Core types (Palace, Star, Chart)
├── constants.ts            # Star defs, Can Chi, Ngũ Hành, nạp âm tables
├── calendar.ts             # Solar↔Lunar conversion (port Lich_HND.py)
├── amduong.ts              # Core algos (port AmDuong.py)
├── diaban.ts               # 12 palaces + Thân (port DiaBan.py)
├── ansao.ts                # Star placement, Tứ Hóa, Đại hạn (port App.py)
├── thienban.ts             # Metadata wrapper (port ThienBan.py)
└── __tests__/
    ├── ansao.test.ts
    ├── diaban.test.ts
    └── amduong.test.ts

app/api/v1/tuvi/
├── chart/route.ts          # POST → compute + return chart JSON
└── compare/route.ts        # POST 2 member IDs → compare

components/tuvi/
├── TuViChart.tsx            # Main grid 4×3 (client component)
├── TuViPalaceCard.tsx       # Single palace card
├── TuViInfoPanel.tsx        # Personal info + Mệnh/Cục/Chủ
├── TuViInput.tsx            # Birth data form (or link from Member)
├── TuViCompare.tsx          # Side-by-side comparison
├── TuViAnalysis.tsx         # AI interpretation panel
└── TuViTabBar.tsx           # Tabs: Lá số | Đại hạn | Phân tích

app/dashboard/tuvi/
├── page.tsx                 # My birth chart
├── compare/page.tsx         # Compare two members
└── [memberId]/page.tsx      # View member's chart
```

### Data Flow

```
Member profile (birth data)
  → TuViInput.tsx or direct from DB
  → POST /api/v1/tuvi/chart
    → ansao.ts (core algorithm)
    → JSON chart result
  → Cache in DB table `tuvi_charts`
  → TuViChart.tsx renders grid
  → TuViAnalysis.tsx calls AI API
  → Cache AI result in tuvi_charts.ai_analysis
```

## Algorithm Port (Python → TypeScript)

### Source: `doanguyen/lasotuvi` (Python)

| Python File | TypeScript File | Description |
|-------------|----------------|-------------|
| `AmDuong.py` (625 lines) | `amduong.ts` | Can Chi, Ngũ Hành, nạp âm, `timTuVi()`, `timCuc()`, `timTrangSinh()`, `timHoaLinh()`, `timThienKhoi()`, `timThienMa()`, `timPhaToai()`, `timTriet()`, `timLuuTru()`, `dichCung()`, `sinhKhac()` |
| `DiaBan.py` (263 lines) | `diaban.ts` | `cungDiaBan` class (12 palaces + Thân), `nhapSao()`, `nhapDaiHan()`, `nhapTieuHan()`, `nhapTuan()`, `nhapTriet()` |
| `ThienBan.py` (82 lines) | `thienban.ts` | Metadata: can/chi ngày giờ, Âm Dương thuận nghịch, Mệnh chủ, Thân chủ, Bản Mệnh |
| `Sao.py` (208 lines) | `constants.ts` | 100+ star definitions with ID, tên, Ngũ Hành, loại, phương vị, Âm Dương |
| `App.py` (473 lines) | `ansao.ts` | `lapDiaBan()` — full star placement: Tử Vi tinh hệ, Thiên Phủ tinh hệ, vòng Lộc Tồn, vòng Địa Chi, vòng Tràng Sinh, sao đôi (Kình/Đà, Không/Kiếp, Hỏa/Linh), Tứ Hóa, Tuần/Triệt |
| `Lich_HND.py` | `calendar.ts` | Lunar ↔ Solar conversion (can reuse existing `lib/calendar/lunar.ts`) |

### Key Algorithm Steps

1. **Convert solar→lunar DOB** (if needed)
2. **Compute Can/Chi** of year, month, day, hour
3. **An Mệnh + Thân** (based on lunar month + hour)
4. **Determine Cục** (Ngũ Hành nạp âm của Mệnh)
5. **An Đại hạn** (based on Cục + Âm Dương thuận/nghịch)
6. **An Tiểu hạn**
7. **An Tử Vi** → determine position based on Cục + lunar day
8. **An Tử Vi tinh hệ** (6 stars: Tử Vi, Liêm Trinh, Thiên Đồng, Vũ Khúc, Thái Dương, Thiên Cơ)
9. **An Thiên Phủ tinh hệ** (8 stars: Thiên Phủ, Thái Âm, Tham Lang, Cự Môn, Thiên Tướng, Thiên Lương, Thất Sát, Phá Quân)
10. **An vòng Lộc Tồn** (12 stars: Lộc Tồn, Bác Sỹ, Lực Sĩ, etc.)
11. **An vòng Địa Chi/Thái Tuế** (12 stars: Thái Tuế, Thiếu Dương, Tang Môn, etc.)
12. **An vòng Tràng Sinh** (12 stars: Tràng Sinh, Mộc Dục, Quan Đới, etc.)
13. **An sao đôi** (Kình Dương/Đà La, Không/Kiếp, Hỏa/Linh, etc.)
14. **An các sao lẻ** (Long Trì, Phượng Các, Tả Phù, Hữu Bật, Văn Xương, Văn Khúc, etc.)
15. **An Tứ Hóa** (based on Can năm)
16. **An Tuần/Triệt**

### Moon Phase Calculation

The original Python uses `Lich_EPHEM.py` for precise ephemeris calculations. For the TypeScript port:

- Recognize that `lunar-javascript` requires moon phase for star calculations
- Use a simplified ephemeris or the existing `lunar-javascript` library
- Fallback: compute JD (Julian Day) using `lib/calendar/lunar.ts` converted algorithm

## Database Schema

```sql
CREATE TABLE tuvi_charts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  chart_data JSONB NOT NULL,         -- Full an sao result
  chart_hash TEXT NOT NULL,          -- SHA256 of input params (for staleness check)
  ai_analysis JSONB,                 -- Cached AI interpretation
  ai_analysis_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(member_id)
);

-- Allow listing charts per family for admin
CREATE INDEX idx_tuvi_charts_family ON tuvi_charts(family_id);
```

### chart_data JSONB Structure

```json
{
  "info": {
    "name": "Nguyễn Văn A",
    "solarDate": "1990-06-15",
    "lunarDate": "1990-05-23",
    "hour": 3,
    "gender": 1,
    "canNam": 7,
    "chiNam": 7,
    "age": 36,
    "menhCuc": "Thủy nhị Cục",
    "menhChu": "Tham lang",
    "thanChu": "Linh tinh",
    "amDuong": "Âm",
    "amDuongMenh": "Âm dương thuận lý",
    "banMenh": "Lộ bàn thổ",
    "sinhKhac": "Bản Mệnh sinh Cục"
  },
  "palaces": [
    {
      "id": 1,
      "name": "Mệnh",
      "chi": "Tỵ",
      "daiHan": "26-35",
      "tieuHan": "Thiên Di",
      "stars": [
        { "id": 1, "name": "Tử Vi", "nguHanh": "Thổ", "status": "V", "type": "chinh-tinh" },
        { "id": 7, "name": "Thiên Phủ", "nguHanh": "Thổ", "status": "M", "type": "chinh-tinh" },
        { "id": 50, "name": "Lộc Tồn", "nguHanh": "Thổ", "status": "", "type": "phu-tinh" },
        { "id": 91, "name": "Hóa Lộc", "nguHanh": "Hỏa", "status": "", "type": "tu-hoa" }
      ],
      "tuan": false,
      "triet": false
    }
  ],
  "compatibility": {} // populated when comparing
}
```

## UI Specification

### TuViChart (main grid)

- **Grid:** 4 columns × 3 rows, CSS Grid, responsive
- **Center cell (cols 2-3, row 2):** Info panel with name, DOB, Mệnh/Cục
- **12 palaces:** Color-coded by Ngũ Hành:
  - Kim → #F5F5F5 (trắng xám)
  - Mộc → #E8F5E9 (xanh lá nhạt)
  - Thủy → #E3F2FD (xanh dương nhạt)
  - Hỏa → #FFF3E0 (cam nhạt)
  - Thổ → #FFF8E1 (vàng nhạt)
- **Star display:**
  - Chính tinh → bold, larger
  - Phụ tinh → normal
  - Tứ Hóa → colored (Lộc=xanh, Quyền=tím, Khoa=xanh dương, Kỵ=đỏ)
  - Sát tinh → red
  - Đặc tính: (V)=xanh, (M)=đỏ, (Đ)=cam, (B)=đen, (H)=xám
- **Click:** Opens a popup/panel showing all stars in that palace with full details
- **Hover:** Tooltip with brief meaning

### TuViAnalysis (AI)

- **Trigger:** Button "Luận giải AI" → spinner → load cached or call AI API
- **Sections:** Tổng quan, Tính cách, Sự nghiệp, Tài lộc, Hôn nhân, Sức khỏe, Vận hạn
- **Cache:** 24h TTL in `tuvi_charts.ai_analysis`
- **AI Prompt:** Include full chart JSON context with star positions and meanings

### TuViCompare

- **Layout:** Two-column side-by-side
- **Header:** Name + Mệnh/Cục on each side
- **Sections:** Mệnh, Tài Bạch, Quan Lộc, Phu Thê (matched palaces)
- **Highlight:** Green=compatible, Red=conflict, Gray=neutral
- **Summary:** AI-generated compatibility analysis

## API Routes

### POST /api/v1/tuvi/chart

```json
// Request
{
  "memberId": "uuid",
  "forceRefresh": false
}

// Response
{
  "success": true,
  "chart": { ... full chart data ... },
  "cached": true
}
```

### POST /api/v1/tuvi/compare

```json
// Request
{
  "memberId1": "uuid",
  "memberId2": "uuid"
}

// Response
{
  "success": true,
  "chart1": { ... },
  "chart2": { ... },
  "compatibility": {
    "menh": "Tương sinh",
    "canChi": "Tam hợp",
    "phuThe": "Tốt",
    "overall": "Hợp",
    "aiAnalysis": "..."
  }
}
```

### POST /api/v1/tuvi/analyze

```json
// Request
{
  "memberId": "uuid",
  "language": "vi"
}

// Response
{
  "success": true,
  "analysis": {
    "tongQuan": "...",
    "tinhCach": "...",
    "suNghiep": "...",
    "taiLoc": "...",
    "honNhan": "...",
    "sucKhoe": "...",
    "vanHan": "..."
  }
}
```

## Error Handling

| Error | HTTP | Cause |
|-------|------|-------|
| INVALID_BIRTH_DATA | 400 | Missing/invalid DOB |
| MEMBER_NOT_FOUND | 404 | Unknown member ID |
| NO_PROFILE | 404 | Member has no birth data |
| ALGORITHM_ERROR | 500 | Calculation failure |
| AI_UNAVAILABLE | 503 | AI API unreachable |

## Testing

- Unit tests for `amduong.ts` (Can Chi, Ngũ Hành, dichCung)
- Unit tests for `diaban.ts` (palace placement)
- Unit tests for `ansao.ts` (full chart computation against known test cases)
- Component tests for `TuViChart`, `TuViPalaceCard`
- API route tests

## Future / Out of Scope

- La bàn phong thủy tương tác (Phần C: feature C)
- Chọn ngày tốt / giờ hoàng đạo (Phần E)
- Bát Trạch / hướng mộ (Phần B)
- API key + tenant quota (super admin feature)
