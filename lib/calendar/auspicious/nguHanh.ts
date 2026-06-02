import { nguHanhNapAm, nguHanh, sinhKhac, ngayThangNamCanChi } from '@/lib/tuvi/amduong'

const MENH_COLORS: Record<string, string[]> = {
  Kim: ['trắng', 'xám', 'bạc'],
  Mộc: ['xanh lá', 'xanh lục'],
  Thủy: ['đen', 'xanh dương', 'xanh nước biển'],
  Hỏa: ['đỏ', 'cam', 'hồng', 'tím'],
  Thổ: ['vàng', 'nâu', 'be'],
}

const MENH_DIRECTIONS: Record<string, string[]> = {
  Kim: ['Tây', 'Tây Bắc'],
  Mộc: ['Đông', 'Đông Nam'],
  Thủy: ['Bắc'],
  Hỏa: ['Nam'],
  Thổ: ['Trung tâm', 'Đông Bắc', 'Tây Nam'],
}

export interface MenhResult {
  menh: string
  tenMenh: string
  colors: string[]
  directions: string[]
}

export interface SoSanhResult {
  ketQua: string
  moTa: string
}

export function traMenh(namSinh: number): MenhResult {
  const { canNam, chiNam } = ngayThangNamCanChi(1, 1, namSinh)
  const hanh = nguHanhNapAm(chiNam, canNam)
  const info = nguHanh(hanh)
  return {
    menh: hanh,
    tenMenh: info.tenCuc,
    colors: MENH_COLORS[hanh] || [],
    directions: MENH_DIRECTIONS[hanh] || [],
  }
}

export function soSanhMenh(nam1: number, nam2: number): SoSanhResult {
  const { canNam: c1, chiNam: ch1 } = ngayThangNamCanChi(1, 1, nam1)
  const { canNam: c2, chiNam: ch2 } = ngayThangNamCanChi(1, 1, nam2)
  const h1 = nguHanh(nguHanhNapAm(ch1, c1)).id
  const h2 = nguHanh(nguHanhNapAm(ch2, c2)).id
  const sk = sinhKhac(h1, h2)

  let ketQua: string
  if (sk === 1 || sk === '1j') ketQua = 'Tương sinh'
  else if (sk === -1 || sk === '-1j') ketQua = 'Tương khắc'
  else ketQua = 'Bình hòa'

  const moTa = ketQua === 'Tương sinh'
    ? 'Hai mệnh bổ trợ cho nhau, tốt cho hợp tác'
    : ketQua === 'Tương khắc'
    ? 'Hai mệnh khắc nhau, cần cân nhắc khi hợp tác'
    : 'Hai mệnh hòa hợp, không ảnh hưởng'

  return { ketQua, moTa }
}
