import type { BatTrachResult, CungPhiResult, HuongDanhGia } from './types'

/** The eight trigrams by number, with their lines from the bottom up and their side of the compass. */
const CUNG: Record<number, { ten: string; que: string; huong: string; degree: number }> = {
  1: { ten: 'Khảm', que: '010', huong: 'Bắc', degree: 0 },
  8: { ten: 'Cấn', que: '001', huong: 'Đông Bắc', degree: 45 },
  3: { ten: 'Chấn', que: '100', huong: 'Đông', degree: 90 },
  4: { ten: 'Tốn', que: '011', huong: 'Đông Nam', degree: 135 },
  9: { ten: 'Ly', que: '101', huong: 'Nam', degree: 180 },
  2: { ten: 'Khôn', que: '000', huong: 'Tây Nam', degree: 225 },
  7: { ten: 'Đoài', que: '110', huong: 'Tây', degree: 270 },
  6: { ten: 'Càn', que: '111', huong: 'Tây Bắc', degree: 315 },
}

export type DuNien = 'Sinh Khí' | 'Thiên Y' | 'Diên Niên' | 'Phục Vị' | 'Tuyệt Mệnh' | 'Ngũ Quỷ' | 'Lục Sát' | 'Họa Hại'

/** The best first, then the worst first. */
export const DU_NIEN: Record<DuNien, { tot: boolean; diem: number; yNghia: string }> = {
  'Sinh Khí': { tot: true, diem: 8, yNghia: 'Tài lộc, sức sống; hợp đặt cửa chính' },
  'Thiên Y': { tot: true, diem: 6, yNghia: 'Sức khỏe, quý nhân giúp đỡ' },
  'Diên Niên': { tot: true, diem: 4, yNghia: 'Hòa thuận, bền lâu, tình cảm gia đình' },
  'Phục Vị': { tot: true, diem: 2, yNghia: 'Yên ổn, vững vàng; hợp đặt bàn thờ' },
  'Tuyệt Mệnh': { tot: false, diem: 0, yNghia: 'Xấu nhất, bệnh tật, hao tổn' },
  'Ngũ Quỷ': { tot: false, diem: 0, yNghia: 'Thị phi, mất mát, bất hòa' },
  'Lục Sát': { tot: false, diem: 0, yNghia: 'Trắc trở tình cảm, kiện tụng' },
  'Họa Hại': { tot: false, diem: 0, yNghia: 'Rủi ro nhỏ, việc không thành' },
}

/** Which lines differ between two trigrams decides the star between them. */
const BIEN: Record<string, DuNien> = {
  '000': 'Phục Vị', '001': 'Sinh Khí', '110': 'Thiên Y', '111': 'Diên Niên',
  '010': 'Tuyệt Mệnh', '011': 'Ngũ Quỷ', '101': 'Lục Sát', '100': 'Họa Hại',
}

export const duNienGiua = (cungA: number, cungB: number): DuNien =>
  BIEN[[0, 1, 2].map((hao) => (CUNG[cungA].que[hao] === CUNG[cungB].que[hao] ? '0' : '1')).join('')]

/** The trigram of a lunar year of birth. Five has none: men take Khôn, women Cấn. */
export function tinhCungPhi(namSinh: number, gioiTinh: 'nam' | 'nữ'): number {
  const so = gioiTinh === 'nam' ? (11 - (namSinh % 9)) % 9 : (namSinh + 4) % 9
  if (so === 5) return gioiTinh === 'nam' ? 2 : 8
  return so || 9
}

export const getCungPhiInfo = (id: number): CungPhiResult => ({
  id,
  ten: CUNG[id]?.ten ?? '',
  nhom: [1, 3, 4, 9].includes(id) ? 'Đông tứ mệnh' : 'Tây tứ mệnh',
})

export function tinhBatTrach(namSinh: number, gioiTinh: 'nam' | 'nữ'): BatTrachResult {
  const cung = tinhCungPhi(namSinh, gioiTinh)
  const thuTu = Object.keys(DU_NIEN)
  const huong = Object.entries(CUNG)
    .map(([id, { huong, degree }]): HuongDanhGia => {
      const sao = duNienGiua(cung, Number(id))
      return { huong, degree, sao, diem: DU_NIEN[sao].diem, loai: DU_NIEN[sao].tot ? 'tốt' : 'xấu', yNghia: DU_NIEN[sao].yNghia }
    })
    .sort((a, b) => thuTu.indexOf(a.sao) - thuTu.indexOf(b.sao))
  return { namSinh, gioiTinh, cungPhi: getCungPhiInfo(cung), huongTot: huong.slice(0, 4), huongXau: huong.slice(4) }
}
