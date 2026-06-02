import { canChiNgay } from '@/lib/tuvi'
import { DIA_CHI } from '@/lib/tuvi/constants'
import type { GioHoangDaoResult } from './types'

const CAN_GIO_MAP: Record<number, { start: number; direction: number }> = {
  1: { start: 1, direction: 1 },
  2: { start: 3, direction: 1 },
  3: { start: 8, direction: -1 },
  4: { start: 5, direction: 1 },
  5: { start: 7, direction: -1 },
  6: { start: 1, direction: 1 },
  7: { start: 3, direction: 1 },
  8: { start: 8, direction: -1 },
  9: { start: 5, direction: 1 },
  10: { start: 7, direction: -1 },
}

const SAO_LABELS: Record<number, string> = {
  1: 'Đại An', 2: 'Lưu Niên', 3: 'Tốc Hỷ', 4: 'Xích Khẩu',
  5: 'Tiểu Cát', 6: 'Không Vong', 7: 'Đại An', 8: 'Lưu Niên',
  9: 'Tốc Hỷ', 10: 'Xích Khẩu', 11: 'Tiểu Cát', 12: 'Không Vong',
}

const HOANG_DAO_POSITIONS = [1, 3, 5, 7, 9, 11]

export function tinhGioHoangDao(ngay: number, thang: number, nam: number): GioHoangDaoResult[] {
  const { canNgay } = canChiNgay(ngay, thang, nam)
  const config = CAN_GIO_MAP[canNgay]
  if (!config) return []

  const results: GioHoangDaoResult[] = []
  for (let i = 0; i < 12; i++) {
    const pos = ((config.start - 1 + i * config.direction + 12) % 12) + 1
    const gioIndex = pos
    const tenGio = DIA_CHI[gioIndex - 1]?.tenChi || ''
    const startHour = (gioIndex * 2 - 3 + 24) % 24
    const endHour = (gioIndex * 2 - 1 + 24) % 24
    results.push({
      gio: `${tenGio} (${startHour}h-${endHour}h)`,
      khung: tenGio,
      sao: SAO_LABELS[pos] || '',
      loai: HOANG_DAO_POSITIONS.includes(i + 1) ? 'Hoàng Đạo' : 'Hắc Đạo',
    })
  }
  return results
}
