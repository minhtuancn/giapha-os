// What a year of birth alone tells: the element, the trigram, whom one matches
// and in which years one builds. Years are lunar ones.

import { DU_NIEN, duNienGiua, getCungPhiInfo, tinhCungPhi } from '@/lib/fengshui/batTrach'
import { ngayThangNamCanChi, nguHanhNapAm, sinhKhac, nguHanh } from './amduong'
import { solar2lunar } from './calendar'
import { DIA_CHI, THIEN_CAN } from './constants'
import type { GioiTinh, NguHanh } from './types'

const NAP_AM = [
  'Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim', 'Sơn Đầu Hỏa', 'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc',
  'Tuyền Trung Thủy', 'Ốc Thượng Thổ', 'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy', 'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc', 'Bích Thượng Thổ', 'Kim Bạch Kim',
  'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim', 'Tang Đố Mộc', 'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy',
]
const CON_GIAP = ['Chuột', 'Trâu', 'Hổ', 'Mèo', 'Rồng', 'Rắn', 'Ngựa', 'Dê', 'Khỉ', 'Gà', 'Chó', 'Lợn']
const MAU: Record<NguHanh, { hop: string; ky: string }> = {
  Kim: { hop: 'trắng, xám, vàng, nâu đất', ky: 'đỏ, hồng, tím' },
  Mộc: { hop: 'xanh lá, đen, xanh dương', ky: 'trắng, xám' },
  Thủy: { hop: 'đen, xanh dương, trắng, xám', ky: 'vàng, nâu đất' },
  Hỏa: { hop: 'đỏ, hồng, tím, xanh lá', ky: 'đen, xanh dương' },
  Thổ: { hop: 'vàng, nâu đất, đỏ, hồng', ky: 'xanh lá' },
}

export interface Birth {
  gender: string | null
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
  lunarYear: number | null
}

/** The lunar year someone was born in. With the year alone, those born before Tết are a year off. */
export function lunarBirthYear(birth: Birth): number | null {
  if (birth.lunarYear) return birth.lunarYear
  const { birthYear, birthMonth, birthDay } = birth
  return birthYear && birthMonth && birthDay ? solar2lunar(birthDay, birthMonth, birthYear).year : birthYear
}

export const gioiTinhOf = (gender: string | null): GioiTinh => (gender === 'female' ? -1 : 1)
export const canChiNam = (nam: number) => {
  const { canNam, chiNam } = ngayThangNamCanChi(1, 1, nam)
  return `${THIEN_CAN[canNam - 1].tenCan} ${DIA_CHI[chiNam - 1].tenChi}`
}
const menhNam = (nam: number) => {
  const { canNam, chiNam } = ngayThangNamCanChi(1, 1, nam)
  return nguHanhNapAm(chiNam, canNam)
}

export function xemTuoi(nam: number, gioiTinh: GioiTinh) {
  const hanh = menhNam(nam)
  return {
    canChi: canChiNam(nam),
    conGiap: CON_GIAP[(nam + 8) % 12],
    napAm: NAP_AM[Math.floor(((nam - 4) % 60) / 2)],
    hanh,
    mau: MAU[hanh],
    cungPhi: getCungPhiInfo(tinhCungPhi(nam, gioiTinh === 1 ? 'nam' : 'nữ')),
  }
}

export type DanhGia = 'good' | 'neutral' | 'bad'
export interface TieuChi {
  key: 'element' | 'stem' | 'branch' | 'trigram'
  rate: DanhGia
  note: string
}

/** How two people match by the four customary comparisons. */
export function hopTuoi(a: { nam: number; gioiTinh: GioiTinh }, b: { nam: number; gioiTinh: GioiTinh }): { criteria: TieuChi[]; points: number } {
  const [first, second] = [xemTuoi(a.nam, a.gioiTinh), xemTuoi(b.nam, b.gioiTinh)]
  const [one, two] = [ngayThangNamCanChi(1, 1, a.nam), ngayThangNamCanChi(1, 1, b.nam)]
  const relation = String(sinhKhac(nguHanh(first.hanh).id, nguHanh(second.hanh).id))
  const apart = Math.abs(one.canNam - two.canNam)
  const branches = `${DIA_CHI[one.chiNam - 1].tenChi} và ${DIA_CHI[two.chiNam - 1].tenChi}`
  const steps = Math.abs(one.chiNam - two.chiNam)
  const sum = one.chiNam + two.chiNam
  const star = duNienGiua(first.cungPhi.id, second.cungPhi.id)

  const criteria: TieuChi[] = [
    {
      key: 'element',
      rate: relation === '0' ? 'neutral' : relation.includes('-1') ? 'bad' : 'good',
      note:
        relation === '0' ? `Cùng mệnh ${first.hanh}, bình hòa`
        : relation === '1' ? `${first.hanh} sinh ${second.hanh}`
        : relation === '1j' ? `${second.hanh} sinh ${first.hanh}`
        : relation === '-1' ? `${first.hanh} khắc ${second.hanh}`
        : `${second.hanh} khắc ${first.hanh}`,
    },
    {
      key: 'stem',
      rate: apart === 5 ? 'good' : apart === 4 || apart === 6 ? 'bad' : 'neutral',
      note: `${THIEN_CAN[one.canNam - 1].tenCan} và ${THIEN_CAN[two.canNam - 1].tenCan}: ${apart === 5 ? 'tương hợp' : apart === 4 || apart === 6 ? 'tương khắc' : 'bình thường'}`,
    },
    {
      key: 'branch',
      ...(steps === 0 ? { rate: 'neutral' as const, note: `${branches}: cùng con giáp` }
        : steps % 4 === 0 ? { rate: 'good' as const, note: `${branches}: tam hợp` }
        : sum === 3 || sum === 15 ? { rate: 'good' as const, note: `${branches}: lục hợp` }
        : steps === 6 ? { rate: 'bad' as const, note: `${branches}: lục xung` }
        : sum === 9 || sum === 21 ? { rate: 'bad' as const, note: `${branches}: lục hại` }
        : steps % 3 === 0 ? { rate: 'neutral' as const, note: `${branches}: cùng nhóm tứ hành xung nhưng không xung trực tiếp` }
        : { rate: 'neutral' as const, note: `${branches}: bình thường` }),
    },
    {
      key: 'trigram',
      rate: DU_NIEN[star].tot ? 'good' : 'bad',
      note: `${first.cungPhi.ten} và ${second.cungPhi.ten}: ${star}, ${DU_NIEN[star].yNghia.toLowerCase()}`,
    },
  ]
  return { criteria, points: criteria.reduce((sum, { rate }) => sum + { good: 2, neutral: 1, bad: 0 }[rate], 0) }
}

const HOANG_OC = [
  { ten: 'Nhất Cát', tot: true }, { ten: 'Nhì Nghi', tot: true }, { ten: 'Tam Địa Sát', tot: false },
  { ten: 'Tứ Tấn Tài', tot: true }, { ten: 'Ngũ Thọ Tử', tot: false }, { ten: 'Lục Hoang Ốc', tot: false },
]
const KIM_LAU: Record<number, string> = { 1: 'Kim Lâu Thân', 3: 'Kim Lâu Thê', 6: 'Kim Lâu Tử', 8: 'Kim Lâu Lục Súc' }
/** The three unlucky years in a row, by the group of three the birth year belongs to. */
const TAM_TAI: Record<number, number[]> = { 1: [3, 4, 5], 3: [9, 10, 11], 0: [6, 7, 8], 2: [12, 1, 2] }

export interface NamXayDung {
  nam: number
  canChi: string
  /** Age counted from one at birth, as elders do. */
  tuoi: number
  kimLau: string | null
  hoangOc: { ten: string; tot: boolean }
  tamTai: boolean
  tot: boolean
}

/** Whether a year suits someone for building a house or a tomb. */
export function xemNamXayDung(namSinh: number, nam: number): NamXayDung {
  const tuoi = nam - namSinh + 1
  const kimLau = KIM_LAU[tuoi % 9] ?? null
  const hoangOc = HOANG_OC[(Math.max(0, Math.floor(tuoi / 10) - 1) + (tuoi % 10)) % 6]
  const tamTai = TAM_TAI[((namSinh + 8) % 12 + 1) % 4].includes((nam + 8) % 12 + 1)
  return { nam, canChi: canChiNam(nam), tuoi, kimLau, hoangOc, tamTai, tot: !kimLau && hoangOc.tot && !tamTai }
}
