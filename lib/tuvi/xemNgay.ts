// What a day and a year hold for someone, by the customary almanac. Nothing
// here is guessed by a model: the assistant only comments on these facts.

import { Solar } from 'lunar-javascript'
import { getChiName, tinhQuanHe } from '@/lib/calendar/auspicious/tuoiHop'
import { tinhGioHoangDao } from '@/lib/calendar/auspicious/gioHoangDao'
import { getActivities } from '@/lib/calendar/dayRules'
import { canChiNam, type DanhGia, hopTuoi, type NamXayDung, xemNamXayDung, xemTuoi } from './tuoi'
import type { GioiTinh, NguHanh } from './types'

export interface YearMonthDay { year: number; month: number; day: number }

/** The branch of a lunar year, 1 for Tý. */
const chiNam = (nam: number) => ((nam + 8) % 12) + 1
const chiOf = (ten: string) => Array.from({ length: 12 }, (_, index) => index + 1).find((id) => getChiName(id) === ten) ?? 0

/** How a branch meets the branch of the year of birth. */
function gap(tuoi: number, chi: number): { rate: DanhGia; note: string } {
  const pair = `${getChiName(tuoi)} và ${getChiName(chi)}`
  if (tuoi === chi) return { rate: 'neutral', note: `Trùng chi ${getChiName(tuoi)} với tuổi` }
  const relation = tinhQuanHe(tuoi, chi)[0].loai
  if (relation === 'Tam hợp' || relation === 'Lục hợp') return { rate: 'good', note: `${pair}: ${relation.toLowerCase()}` }
  if (relation === 'Lục xung') return { rate: 'bad', note: `${pair}: lục xung` }
  if ([9, 21].includes(tuoi + chi)) return { rate: 'bad', note: `${pair}: lục hại` }
  return { rate: 'neutral', note: `${pair}: bình thường` }
}

const TAM_NUONG = [3, 7, 13, 18, 22, 27]
const NGUYET_KY = [5, 14, 23]
/** What people pick a day for, among the works the almanac names. */
export const VIEC = ['Cưới hỏi', 'Khai trương', 'Động thổ', 'Xuất hành', 'Ký kết', 'Cầu tài'] as const
export type Viec = (typeof VIEC)[number]

export interface NgayXem extends YearMonthDay {
  amLich: string
  canChi: string
  truc: string
  hoangDao: boolean
  /** Lunar days people avoid whatever the rest says. */
  kieng: 'Tam Nương' | 'Nguyệt Kỵ' | null
  /** With the year of birth; null when nobody was chosen. */
  voiTuoi: { rate: DanhGia; note: string } | null
  nen: string[]
  tranh: string[]
  gioTot: string[]
  rate: DanhGia
}

export function xemNgay({ year, month, day }: YearMonthDay, namSinh: number | null): NgayXem {
  const { lunar, canChi, truc, goodActivities, badActivities, isGoodDay, isBadDay } = getActivities(new Date(year, month - 1, day))
  const type = (Solar.fromYmd(year, month, day).getLunar() as unknown as { getDayTianShenType(): string }).getDayTianShenType()
  const hoangDao = type === '黄道'
  const kieng = TAM_NUONG.includes(lunar.day) ? 'Tam Nương' : NGUYET_KY.includes(lunar.day) ? 'Nguyệt Kỵ' : null
  const voiTuoi = namSinh ? gap(chiNam(namSinh), chiOf(canChi.day.split(' ')[1])) : null
  const points = (hoangDao ? 1 : -1) + (isGoodDay ? 1 : isBadDay ? -1 : 0) + (kieng ? -1 : 0) + (voiTuoi ? { good: 1, neutral: 0, bad: -2 }[voiTuoi.rate] : 0)
  return {
    year, month, day,
    amLich: `${lunar.day}/${lunar.month}${lunar.isLeap ? ' nhuận' : ''}`,
    canChi: canChi.day,
    truc, hoangDao, kieng, voiTuoi,
    nen: goodActivities,
    tranh: badActivities,
    gioTot: tinhGioHoangDao(day, month, year).filter(({ loai }) => loai === 'Hoàng Đạo').map(({ gio }) => gio),
    rate: points >= 1 ? 'good' : points <= -2 ? 'bad' : 'neutral',
  }
}

/** The days from one on that suit a work and do not clash with the ages of those it concerns. */
export function chonNgay(viec: Viec, from: YearMonthDay, days: number, namSinh: number[]): NgayXem[] {
  return Array.from({ length: days }, (_, step) => {
    const at = new Date(Date.UTC(from.year, from.month - 1, from.day + step))
    return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }
  }).flatMap((at) => {
    const all = (namSinh.length ? namSinh : [null]).map((nam) => xemNgay(at, nam))
    return all.every(({ rate, nen, kieng }) => rate === 'good' && nen.includes(viec) && !kieng) ? [all[0]] : []
  })
}

const SAO: Record<string, { rate: DanhGia; note: string }> = {
  'La Hầu': { rate: 'bad', note: 'Dễ vướng lời qua tiếng lại, giấy tờ; giữ lời nói, đọc kỹ trước khi ký.' },
  'Kế Đô': { rate: 'bad', note: 'Dễ lo nghĩ, hiểu lầm trong nhà; giữ sức khỏe và sự bình tĩnh.' },
  'Thái Bạch': { rate: 'bad', note: 'Dễ hao tiền; tránh vay mượn lớn, đầu tư vội.' },
  'Vân Hớn': { rate: 'neutral', note: 'Mọi việc bình thường; tránh nóng nảy, tranh cãi.' },
  'Thổ Tú': { rate: 'neutral', note: 'Hay bất an, dễ gặp người không thật lòng; đi lại cẩn thận.' },
  'Thủy Diệu': { rate: 'good', note: 'Có lộc, thuận việc đi lại, giao tiếp; tránh cãi cọ.' },
  'Thái Âm': { rate: 'good', note: 'Thuận nhà cửa, tiền bạc và việc của phụ nữ trong nhà.' },
  'Thái Dương': { rate: 'good', note: 'Thuận công danh, được người lớn giúp đỡ.' },
  'Mộc Đức': { rate: 'good', note: 'Vui vẻ, thuận cưới hỏi và việc chung.' },
}
/** The nine ruling stars by the age counted from one at birth, modulo nine. */
const SAO_NAM = ['Mộc Đức', 'La Hầu', 'Thổ Tú', 'Thủy Diệu', 'Thái Bạch', 'Thái Dương', 'Vân Hớn', 'Kế Đô', 'Thái Âm']
const SAO_NU = ['Thủy Diệu', 'Kế Đô', 'Vân Hớn', 'Mộc Đức', 'Thái Âm', 'Thổ Tú', 'La Hầu', 'Thái Dương', 'Thái Bạch']

export interface NamXem extends NamXayDung {
  sao: { ten: string; rate: DanhGia; note: string }
  voiTuoi: { rate: DanhGia; note: string }
  /** The twelve lunar months against the year of birth. */
  thang: Array<{ thang: number; chi: string; rate: DanhGia; note: string }>
  rate: DanhGia
}

export function xemNam(namSinh: number, gioiTinh: GioiTinh, nam: number): NamXem {
  const building = xemNamXayDung(namSinh, nam)
  const ten = (gioiTinh === 1 ? SAO_NAM : SAO_NU)[building.tuoi % 9]
  const met = gap(chiNam(namSinh), chiNam(nam))
  const voiTuoi = chiNam(namSinh) === chiNam(nam) ? { rate: 'neutral' as const, note: `Năm tuổi (${canChiNam(nam)}): nên giữ nhịp cũ, tránh thay đổi lớn` } : met
  const points = { good: 1, neutral: 0, bad: -1 }
  const total = points[SAO[ten].rate] + points[voiTuoi.rate] - (building.tamTai ? 1 : 0)
  return {
    ...building,
    sao: { ten, ...SAO[ten] },
    voiTuoi,
    // The first lunar month is Dần.
    thang: Array.from({ length: 12 }, (_, index) => {
      const chi = ((index + 2) % 12) + 1
      return { thang: index + 1, chi: getChiName(chi), ...gap(chiNam(namSinh), chi) }
    }),
    rate: total > 0 ? 'good' : total < -1 ? 'bad' : 'neutral',
  }
}

/** Years of birth of the other gender within reach, those that match best first. */
export function tuoiHop(namSinh: number, gioiTinh: GioiTinh, from: number, to: number) {
  const other = gioiTinh === 1 ? -1 : 1
  return Array.from({ length: to - from + 1 }, (_, step) => from + step)
    .map((nam) => ({ nam, canChi: canChiNam(nam), ...hopTuoi({ nam: namSinh, gioiTinh }, { nam, gioiTinh: other }) }))
    .sort((a, b) => b.points - a.points || Math.abs(a.nam - namSinh) - Math.abs(b.nam - namSinh))
}

const NGHE: Record<NguHanh, string[]> = {
  Kim: ['cơ khí, kim loại', 'tài chính, ngân hàng', 'luật, thanh tra', 'công nghệ, máy móc'],
  Mộc: ['giáo dục, xuất bản', 'nông lâm, cây cảnh', 'nội thất, đồ gỗ', 'y dược'],
  Thủy: ['vận tải, du lịch', 'thương mại, bán hàng', 'truyền thông', 'thủy sản, đồ uống'],
  Hỏa: ['điện, năng lượng', 'ẩm thực', 'quảng cáo, thiết kế', 'biểu diễn'],
  Thổ: ['xây dựng, địa ốc', 'gốm sứ, vật liệu', 'nông nghiệp', 'quản lý, hành chính'],
}
/** The element that feeds each one. */
const SINH: Record<NguHanh, NguHanh> = { Kim: 'Thổ', Mộc: 'Thủy', Thủy: 'Kim', Hỏa: 'Mộc', Thổ: 'Hỏa' }

/** Kinds of work the element of someone's year is said to suit: its own, and the one that feeds it. */
export function ngheHop(namSinh: number) {
  const { hanh } = xemTuoi(namSinh, 1)
  return { hanh, chinh: NGHE[hanh], duocSinh: { hanh: SINH[hanh], nghe: NGHE[SINH[hanh]] } }
}
