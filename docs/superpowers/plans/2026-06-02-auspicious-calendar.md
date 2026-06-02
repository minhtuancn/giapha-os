# Chọn Ngày Tốt — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build Giờ Hoàng Đạo, Ngày tốt cho việc, Tuổi hợp/xung, Ngũ Hành tương sinh/tương khắc modules.

**Architecture:** All algorithms in `lib/calendar/auspicious/`, API routes in `app/api/v1/calendar/`, components in `components/calendar/`, page at `app/dashboard/calendar/`. Reuses `dichCung`, `THIEN_CAN`, `DIA_CHI`, `nguHanhNapAm`, `sinhKhac` from existing `lib/tuvi/`.

**Tech Stack:** TypeScript, Next.js 16, Jest, Tailwind CSS.

---

### Task 1: Types + Giờ Hoàng Đạo

**Files:**
- Create: `lib/calendar/auspicious/types.ts`
- Create: `lib/calendar/auspicious/gioHoangDao.ts`
- Test: `__tests__/lib/calendar/auspicious/gioHoangDao.test.ts`

**Types file:**
```typescript
export interface GioHoangDaoResult {
  gio: string
  khung: string
  sao: string
  loai: 'Hoàng Đạo' | 'Hắc Đạo'
}

export interface NgayDanhGia {
  diem: number
  nhanXet: string
}

export interface TuoiQuanHe {
  loai: string
  moTa: string
}
```

**Giờ Hoàng Đạo algorithm:**
```typescript
import { canChiNgay } from '@/lib/tuvi'
import { DIA_CHI } from '@/lib/tuvi/constants'

const CAN_GIO_MAP: Record<number, { start: number; direction: number }> = {
  1: { start: 1, direction: 1 },  // Giáp → Đại An, thuận
  2: { start: 3, direction: 1 },  // Ất → Xích Khẩu, thuận
  3: { start: 8, direction: -1 }, // Bính → Lưu Niên, nghịch
  4: { start: 5, direction: 1 },  // Đinh → Tiểu Cát, thuận
  5: { start: 7, direction: -1 }, // Mậu → Không Vong, nghịch
  6: { start: 1, direction: 1 },  // Kỷ → Đại An, thuận
  7: { start: 3, direction: 1 },  // Canh → Xích Khẩu, thuận
  8: { start: 8, direction: -1 }, // Tân → Lưu Niên, nghịch
  9: { start: 5, direction: 1 },  // Nhâm → Tiểu Cát, thuận
  10: { start: 7, direction: -1 }, // Quý → Không Vong, nghịch
}

const SAO_NAMES = [
  '', 'Đại An', 'Lưu Niên', 'Tốc Hỷ', 'Xích Khẩu', 'Tiểu Cát', 'Không Vong',
  'Đại An', 'Lưu Niên', 'Tốc Hỷ', 'Xích Khẩu', 'Tiểu Cát', 'Không Vong',
]

const HOANG_DAO_INDICES = [1, 2, 4, 5, 7, 8, 10, 11]

export function tinhGioHoangDao(ngay: number, thang: number, nam: number): GioHoangDaoResult[] {
  const { canNgay } = canChiNgay(ngay, thang, nam)
  const config = CAN_GIO_MAP[canNgay]
  if (!config) return []

  const results: GioHoangDaoResult[] = []
  for (let i = 0; i < 12; i++) {
    const pos = ((config.start - 1 + i * config.direction + 12) % 12) + 1
    const gioIndex = (pos + 1) % 12 + 1
    results.push({
      gio: `${DIA_CHI[gioIndex - 1]?.tenChi || ''} (${(gioIndex * 2 - 3 + 24) % 24}h-${(gioIndex * 2 - 1 + 24) % 24}h)`,
      khung: DIA_CHI[gioIndex - 1]?.tenChi || '',
      sao: SAO_NAMES[pos] || '',
      loai: HOANG_DAO_INDICES.includes(i) ? 'Hoàng Đạo' : 'Hắc Đạo',
    })
  }
  return results
}
```

Tests: 6 tests covering different can ngay values, all 12 giờ present, exactly 6 Hoàng Đạo + 6 Hắc Đạo.

---

### Task 2: Ngày tốt cho việc + Trực

**Files:**
- Create: `lib/calendar/auspicious/ngayTot.ts`
- Test: `__tests__/lib/calendar/auspicious/ngayTot.test.ts`

```typescript
import { ngayThangNamCanChi } from '@/lib/tuvi'

const TRUC = ['Kiến', 'Trừ', 'Mãn', 'Bình', 'Định', 'Chấp', 'Phá', 'Nguy', 'Thành', 'Thu', 'Khai', 'Bế']

const TRUC_EVENT_MAP: Record<string, string[]> = {
  'Kiến': ['khai trương', 'xuất hành', 'cưới hỏi'],
  'Trừ': ['tẩy uế', 'cắt may', 'chữa bệnh'],
  'Mãn': ['nhập trạch', 'cưới hỏi', 'mua xe'],
  'Bình': ['xây tường', 'đắp nền'],
  'Định': ['an táng', 'khai trương'],
  'Chấp': ['cưới hỏi', 'nhập trạch'],
  'Phá': ['phá dỡ', 'đào ao'],
  'Nguy': ['an táng'],
  'Thành': ['khai trương', 'giao dịch', 'ký hợp đồng'],
  'Thu': ['an táng', 'cải táng', 'xây mộ'],
  'Khai': ['xuất hành', 'cưới hỏi', 'khai trương'],
  'Bế': ['an táng'],
}

export function tinhTruc(ngay: number, thang: number, nam: number): string {
  const { canNam, chiNam } = ngayThangNamCanChi(ngay, thang, nam)
  const tietKhiStart = ((canNam - 1) % 5) * 3 + ((chiNam - 1) % 4)
  const offset = (ngay + thang * 2 + tietKhiStart) % 12
  return TRUC[offset]
}

export function danhGiaNgay(ngay: number, thang: number, nam: number): Record<string, NgayDanhGia> {
  const truc = tinhTruc(ngay, thang, nam)
  const events = ['cưới hỏi', 'xây nhà', 'an táng', 'cải táng', 'khai trương', 'xuất hành', 'ký hợp đồng']
  const result: Record<string, NgayDanhGia> = {}
  for (const evt of events) {
    const tot = TRUC_EVENT_MAP[truc]?.includes(evt) || false
    result[evt] = {
      diem: tot ? 5 : 2,
      nhanXet: tot ? `Ngày ${truc}, tốt cho ${evt}` : `Ngày ${truc}, không phù hợp ${evt}`,
    }
  }
  return result
}
```

Tests: 6 tests covering truc calculation, event scoring, edge cases.

---

### Task 3: Tuổi hợp/xung + Ngũ Hành

**Files:**
- Create: `lib/calendar/auspicious/tuoiHop.ts`
- Create: `lib/calendar/auspicious/nguHanh.ts`
- Test: `__tests__/lib/calendar/auspicious/tuoiHop.test.ts`
- Test: `__tests__/lib/calendar/auspicious/nguHanh.test.ts`

```typescript
// tuoiHop.ts
export const TAM_HOP = [[1, 5, 9], [3, 7, 11], [4, 8, 12], [2, 6, 10]]
export const LUC_HOP = [[1, 2], [3, 12], [4, 11], [5, 10], [6, 9], [7, 8]]
export const TU_HANH_XUNG = [[1, 7, 4, 10], [3, 9, 6, 12], [5, 11, 2, 8]]
export const LUC_XUNG = [[1, 7], [2, 8], [3, 9], [4, 10], [5, 11], [6, 12]]

export function tinhQuanHe(chi1: number, chi2: number): TuoiQuanHe[] {
  const result: TuoiQuanHe[] = []
  // Check tam hop
  for (const group of TAM_HOP) {
    if (group.includes(chi1) && group.includes(chi2) && chi1 !== chi2)
      result.push({ loai: 'Tam hợp', moTa: `${chi1} và ${chi2} là Tam hợp` })
  }
  // Check luc hop
  for (const pair of LUC_HOP) {
    if (pair.includes(chi1) && pair.includes(chi2))
      result.push({ loai: 'Lục hợp', moTa: 'Rất tốt, hợp tác lâu dài' })
  }
  // Check luc xung
  for (const pair of LUC_XUNG) {
    if (pair.includes(chi1) && pair.includes(chi2))
      result.push({ loai: 'Lục xung', moTa: 'Xung khắc, tránh hợp tác' })
  }
  return result.length > 0 ? result : [{ loai: 'Bình thường', moTa: 'Không hợp không xung' }]
}
```

```typescript
// nguHanh.ts - simple wrapper reusing tuvi functions
import { nguHanhNapAm, nguHanh, sinhKhac, ngayThangNamCanChi } from '@/lib/tuvi'

const MENH_COLORS: Record<string, string[]> = {
  Kim: ['trắng', 'xám', 'bạc'],
  Mộc: ['xanh lá', 'xanh lục'],
  Thủy: ['đen', 'xanh dương', 'xanh nước biển'],
  Hỏa: ['đỏ', 'cam', 'hồng', 'tím'],
  Thổ: ['vàng', 'nâu', 'be'],
}

export function traMenh(namSinh: number): { menh: string; tenMenh: string; colors: string[] } {
  const { canNam, chiNam } = ngayThangNamCanChi(1, 1, namSinh)
  const hanh = nguHanhNapAm(chiNam, canNam)
  const tenMenh = nguHanh(hanh).tenCuc
  return { menh: hanh, tenMenh, colors: MENH_COLORS[hanh] || [] }
}

export function soSanhMenh(nam1: number, nam2: number): { ketQua: string; moTa: string } {
  const { canNam: c1, chiNam: ch1 } = ngayThangNamCanChi(1, 1, nam1)
  const { canNam: c2, chiNam: ch2 } = ngayThangNamCanChi(1, 1, nam2)
  const h1 = nguHanh(nguHanhNapAm(ch1, c1)).id
  const h2 = nguHanh(nguHanhNapAm(ch2, c2)).id
  const sk = sinhKhac(h1, h2)
  // ... return human readable
}
```

Tests: 8 tests for tuoiHop (all combos), 6 tests for nguHanh (tra menh, so sanh).

---

### Task 4: API routes

**Files:**
- Create: `app/api/v1/calendar/hoang-dao/route.ts`
- Create: `app/api/v1/calendar/ngay-tot/route.ts`
- Create: `app/api/v1/calendar/tuoi-hop/route.ts`
- Create: `app/api/v1/calendar/ngu-hanh/route.ts`

Each route receives query params, calls the corresponding function, returns JSON. CRUD pattern matching existing API routes.

Example hoang-dao:
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { tinhGioHoangDao } from '@/lib/calendar/auspicious/gioHoangDao'

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date') || new Date().toISOString().split('T')[0]
  const [y, m, d] = date.split('-').map(Number)
  const gio = tinhGioHoangDao(d, m, y)
  return NextResponse.json({ date, gio, hoangDao: gio.filter(g => g.loai === 'Hoàng Đạo').length })
}
```

---

### Task 5: UI components + Dashboard page

**Files:**
- Create: `components/calendar/GioHoangDao.tsx`
- Create: `components/calendar/NgayTotCalendar.tsx`
- Create: `components/calendar/TuoiHopPanel.tsx`
- Create: `components/calendar/NguHanhPanel.tsx`
- Create: `app/dashboard/calendar/page.tsx`
- Modify: `components/HeaderMenu.tsx` (add link)

Simple client components calling the API routes with fetch. Same pattern as Tử Vi components.

---

### Task 6: Verify build + lint

- `pnpm lint` → 0 errors
- `pnpm jest` → all tests pass (existing + new)
- Commit: "chore: finalize auspicious calendar module"
