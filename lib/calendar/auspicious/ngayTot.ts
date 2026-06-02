import { ngayThangNamCanChi } from '@/lib/tuvi'
import type { NgayDanhGia } from './types'

const TRUC = ['Kiến', 'Trừ', 'Mãn', 'Bình', 'Định', 'Chấp', 'Phá', 'Nguy', 'Thành', 'Thu', 'Khai', 'Bế']

const TRUC_GOOD_FOR: Record<string, string[]> = {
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

const EVENTS = ['cưới hỏi', 'xây nhà', 'an táng', 'cải táng', 'khai trương', 'xuất hành', 'ký hợp đồng', 'nhập trạch', 'mua xe', 'sửa nhà', 'tẩy uế', 'cắt may', 'chữa bệnh', 'xây tường', 'đắp nền', 'phá dỡ', 'đào ao']

export function tinhTruc(ngay: number, thang: number, nam: number): string {
  const { canNam } = ngayThangNamCanChi(ngay, thang, nam)
  const tietKhiStart = ((canNam - 1) % 5) * 3
  const offset = (ngay + thang * 3 + tietKhiStart) % 12
  return TRUC[offset]
}

export function danhGiaNgay(ngay: number, thang: number, nam: number): Record<string, NgayDanhGia> {
  const truc = tinhTruc(ngay, thang, nam)
  const result: Record<string, NgayDanhGia> = {}
  for (const evt of EVENTS) {
    const tot = TRUC_GOOD_FOR[truc]?.includes(evt) ?? false
    result[evt] = {
      diem: tot ? 5 : 2,
      nhanXet: tot
        ? `Ngày ${truc}, tốt cho ${evt}`
        : `Ngày ${truc}, không phù hợp ${evt}`,
    }
  }
  return result
}

export function getTrucList(): string[] {
  return [...TRUC]
}
