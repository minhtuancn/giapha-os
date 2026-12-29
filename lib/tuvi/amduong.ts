import type { NguHanh } from './types'
import { jdFromDate } from './calendar'

const NGU_HANH_MAP: Record<string, { id: number; tenHanh: string; cuc: number; tenCuc: string }> = {
  Kim: { id: 1, tenHanh: 'Kim', cuc: 4, tenCuc: 'Kim tứ cục' },
  Mộc: { id: 2, tenHanh: 'Mộc', cuc: 3, tenCuc: 'Mộc tam cục' },
  Thủy: { id: 3, tenHanh: 'Thủy', cuc: 2, tenCuc: 'Thủy nhị cục' },
  Hỏa: { id: 4, tenHanh: 'Hỏa', cuc: 6, tenCuc: 'Hỏa lục cục' },
  Thổ: { id: 5, tenHanh: 'Thổ', cuc: 5, tenCuc: 'Thổ ngũ cục' },
}

const NGU_HANH_SHORT: Record<string, string> = {
  K: 'Kim',
  M: 'Mộc',
  H: 'Hỏa',
}

export function nguHanh(ten: string): { id: number; tenHanh: string; cuc: number; tenCuc: string } {
  const entry = NGU_HANH_MAP[ten]
  if (entry) return entry
  const short = NGU_HANH_SHORT[ten]
  if (short) return NGU_HANH_MAP[short]
  if (ten === 'T') {
    return NGU_HANH_MAP['Thủy']
  }
  throw new Error(`Invalid element name: ${ten}`)
}

const NAP_AM_TABLE: NguHanh[] = [
  'Kim', 'Hỏa', 'Mộc', 'Thổ', 'Kim',
  'Hỏa', 'Thủy', 'Thổ', 'Kim', 'Mộc',
  'Thủy', 'Thổ', 'Hỏa', 'Mộc', 'Thủy',
  'Kim', 'Hỏa', 'Mộc', 'Thổ', 'Kim',
  'Hỏa', 'Thủy', 'Thổ', 'Kim', 'Mộc',
  'Thủy', 'Thổ', 'Hỏa', 'Mộc', 'Thủy',
]

export function nguHanhNapAm(diaChi: number, thienCan: number): NguHanh {
  const canIdx = thienCan - 1
  const chiIdx = diaChi - 1
  const sexagenaryIndex = (canIdx * 6 - chiIdx * 5 + 60) % 60
  const pairIndex = Math.floor(sexagenaryIndex / 2)
  return NAP_AM_TABLE[pairIndex]
}

export function dichCung(cungBanDau: number, ...args: number[]): number {
  let result = cungBanDau
  for (const delta of args) {
    result += delta
  }
  result %= 12
  if (result < 0) result += 12
  if (result === 0) result = 12
  return result
}

export function khoangCachCung(cung1: number, cung2: number, chieu?: number): number {
  const diff = (cung2 - cung1 + 12) % 12
  if (chieu === 1) return diff
  if (chieu === -1) return (12 - diff) % 12
  return Math.min(diff, 12 - diff)
}

export function ngayThangNamCanChi(nn: number, tt: number, nnnn: number): { canThang: number; canNam: number; chiNam: number } {
  const canThang = (nnnn * 12 + tt + 3) % 10 + 1
  const canNam = (nnnn + 6) % 10 + 1
  const chiNam = (nnnn + 8) % 12 + 1
  return { canThang, canNam, chiNam }
}

export function canChiNgay(nn: number, tt: number, nnnn: number): { canNgay: number; chiNgay: number } {
  const jd = jdFromDate(nn, tt, nnnn)
  const canNgay = (jd + 9) % 10 + 1
  const chiNgay = (jd + 1) % 12 + 1
  return { canNgay, chiNgay }
}

export function timCuc(viTriCungMenh: number, canNamSinh: number): NguHanh {
  const canThangGieng = (canNamSinh * 2 + 1) % 10
  let canThangMenh = ((viTriCungMenh + 9) % 12 + canThangGieng) % 10
  if (canThangMenh === 0) canThangMenh = 10
  return nguHanhNapAm(viTriCungMenh, canThangMenh)
}

export function timTuVi(cuc: number, ngaySinhAm: number): number {
  if (cuc < 1 || cuc > 6 || ![2, 3, 4, 5, 6].includes(cuc)) {
    throw new Error(`Invalid cuc value: ${cuc}. Must be 2, 3, 4, 5, or 6.`)
  }
  const cucBanDau = cuc
  let cungDan = 3
  while (cuc < ngaySinhAm) {
    cuc += cucBanDau
    cungDan += 1
  }
  let saiLech = cuc - ngaySinhAm
  if (saiLech % 2 !== 0) {
    saiLech = -saiLech
  }
  return dichCung(cungDan, saiLech)
}

export function timTrangSinh(cucSo: number): number {
  if (cucSo === 6) return 3
  if (cucSo === 4) return 6
  if (cucSo === 2 || cucSo === 5) return 9
  if (cucSo === 3) return 12
  throw new Error(`Invalid cucSo value: ${cucSo}`)
}

export function timHoaLinh(
  chiNamSinh: number,
  gioSinh: number,
  gioiTinh: number,
  amDuongNamSinh: number,
): [number, number] {
  // Where both start counting, by the group of three the birth year belongs to.
  const [hoa, linh] = {
    1: [3, 11], // Thân Tý Thìn
    2: [4, 11], // Tỵ Dậu Sửu
    3: [2, 4], // Dần Ngọ Tuất
    0: [10, 11], // Hợi Mão Mùi
  }[chiNamSinh % 4]!
  const dir = amDuongNamSinh === gioiTinh ? 1 : -1
  return [dichCung(hoa, dir * (gioSinh - 1)), dichCung(linh, -dir * (gioSinh - 1))]
}

// Giáp Mậu ở Sửu, Ất Kỷ ở Tý, Bính Đinh ở Hợi, Canh Tân ở Ngọ, Nhâm Quý ở Mão.
const THIEN_KHOI: (number | null)[] = [null, 2, 1, 12, 12, 2, 1, 7, 7, 4, 4]

export function timThienKhoi(canNam: number): number {
  const val = THIEN_KHOI[canNam]
  if (val == null) throw new Error(`Invalid canNam value: ${canNam}`)
  return val as number
}

const THIEN_QUAN: (number | null)[] = [null, 8, 5, 6, 3, 4, 10, 12, 10, 11, 7]
const THIEN_PHUC: (number | null)[] = [null, 10, 9, 1, 12, 4, 3, 7, 6, 7, 6]

export function timThienQuanThienPhuc(canNam: number): [number, number] {
  const quan = THIEN_QUAN[canNam]
  const phuc = THIEN_PHUC[canNam]
  if (quan == null || phuc == null) {
    throw new Error(`Invalid canNam value: ${canNam}`)
  }
  return [quan as number, phuc as number]
}

export function timCoThan(chiNam: number): number {
  if (chiNam === 12 || chiNam <= 2) return 3
  if (chiNam <= 5) return 6
  if (chiNam <= 8) return 9
  return 12
}

export function timThienMa(chiNam: number): number {
  const r = chiNam % 4
  if (r === 1) return 3
  if (r === 2) return 12
  if (r === 3) return 9
  return 6
}

export function timPhaToai(chiNam: number): number {
  const r = chiNam % 3
  if (r === 0) return 10
  if (r === 1) return 6
  return 2
}

export function timTriet(canNam: number): [number, number] {
  const r = canNam % 5
  if (r === 1) return [9, 10]
  if (r === 2) return [7, 8]
  if (r === 3) return [5, 6]
  if (r === 4) return [3, 4]
  return [1, 2]
}

const LUU_HA: (number | null)[] = [null, 10, 11, 8, 5, 6, 7, 9, 4, 12, 3]
const THIEN_TRU: (number | null)[] = [null, 6, 7, 1, 6, 7, 9, 3, 7, 10, 11]

export function timLuuTru(canNam: number): [number, number] {
  const luu = LUU_HA[canNam]
  const tru = THIEN_TRU[canNam]
  if (luu == null || tru == null) {
    throw new Error(`Invalid canNam value: ${canNam}`)
  }
  return [luu as number, tru as number]
}

const SINH_KHAC_MATRIX: (number | string | null)[][] = [
  [null, null, null, null, null, null],
  [null, 0, -1, 1, '-1j', '1j'],
  [null, '-1j', 0, '1j', 1, -1],
  [null, '1j', -1, 0, 1, '-1j'],
  [null, -1, '1j', '-1j', 0, 1],
  [null, 1, '-1j', -1, '1j', 0],
]

export function sinhKhac(hanh1: number, hanh2: number): number | string {
  const val = SINH_KHAC_MATRIX[hanh1][hanh2]
  return val as number | string
}
