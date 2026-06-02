import type { CungPhiResult, HuongDanhGia, BatTrachResult } from './types'

const CUNG_PHI: Record<number, string> = {
  1: 'Khảm', 2: 'Khôn', 3: 'Chấn', 4: 'Tốn',
  5: 'Trung cung', 6: 'Càn', 7: 'Đoài', 8: 'Cấn', 9: 'Ly',
}

const DONG_MENH = [1, 3, 4, 9]
const TAY_MENH = [2, 6, 7, 8]

const HUONG_NAMES = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc']
const HUONG_DEG = [0, 45, 90, 135, 180, 225, 270, 315]

const HUONG_TOT: Record<number, number[]> = {
  1: [3, 2, 4, 0],
  2: [6, 7, 5, 1],
  3: [0, 4, 2, 3],
  4: [0, 4, 3, 2],
  6: [6, 1, 5, 7],
  7: [4, 1, 6, 7],
  8: [1, 6, 7, 5],
  9: [2, 3, 0, 4],
}

const SAO_TOT = ['Sinh Khí', 'Thiên Y', 'Diên Niên', 'Phục Vị']
const SAO_XAU = ['Tuyệt Mệnh', 'Ngũ Quỷ', 'Lục Sát', 'Họa Hại']

export function tinhCungPhi(namSinh: number, gioiTinh: 'nam' | 'nữ'): number {
  const sum = namSinh.toString().split('').reduce((a, b) => a + parseInt(b), 0)
  const r = sum % 9
  if (gioiTinh === 'nữ') {
    return r === 0 ? 9 : r
  }
  const cp = (2 * r + 4) % 9
  return cp === 0 ? 9 : cp
}

export function getCungPhiInfo(id: number): CungPhiResult {
  const ten = CUNG_PHI[id] || ''
  return {
    id,
    ten,
    nhom: DONG_MENH.includes(id) ? 'Đông tứ mệnh' : 'Tây tứ mệnh',
  }
}

export function tinhBatTrach(namSinh: number, gioiTinh: 'nam' | 'nữ'): BatTrachResult {
  const cp = tinhCungPhi(namSinh, gioiTinh)
  const tot = HUONG_TOT[cp] || []
  const allIdx = [0, 1, 2, 3, 4, 5, 6, 7]
  const xauIdx = allIdx.filter(i => !tot.includes(i))

  return {
    namSinh,
    gioiTinh,
    cungPhi: getCungPhiInfo(cp),
    huongTot: tot.map((idx, i) => ({
      huong: HUONG_NAMES[idx],
      degree: HUONG_DEG[idx],
      sao: SAO_TOT[i],
      diem: 8 - i * 2,
      loai: 'tốt',
    })),
    huongXau: xauIdx.map((idx, i) => ({
      huong: HUONG_NAMES[idx],
      degree: HUONG_DEG[idx],
      sao: SAO_XAU[i] || '',
      diem: 0,
      loai: 'xấu',
    })),
  }
}
