import type { DuNien } from './batTrach'
import type { BatTrachResult } from './types'

/** Where each part of a house does best, by the eight stars, and what to mind there. */
const PHONG: Array<{ ten: string; sao: DuNien[]; luuY: string }> = [
  { ten: 'Cửa chính, cổng', sao: ['Sinh Khí', 'Diên Niên', 'Thiên Y'], luuY: 'Lấy hướng nhìn từ trong nhà ra. Tránh cửa thông thẳng ra cửa sau.' },
  { ten: 'Bàn thờ', sao: ['Phục Vị', 'Diên Niên', 'Thiên Y'], luuY: 'Lưng tựa tường vững, nơi yên tĩnh; không đặt dưới xà, cạnh nhà vệ sinh hay bếp.' },
  { ten: 'Bếp', sao: ['Thiên Y', 'Sinh Khí', 'Diên Niên'], luuY: 'Mặt bếp quay về hướng tốt; bếp không sát bồn rửa hay đối diện cửa chính.' },
  { ten: 'Giường ngủ', sao: ['Diên Niên', 'Thiên Y', 'Phục Vị'], luuY: 'Lấy hướng đầu giường. Đầu giường tựa tường, tránh gương chiếu thẳng vào giường.' },
  { ten: 'Bàn làm việc, bàn học', sao: ['Sinh Khí', 'Phục Vị', 'Thiên Y'], luuY: 'Lấy hướng mặt nhìn. Lưng có tường, tránh quay lưng ra cửa.' },
]

/** For each part of the house the directions to choose, best first. */
export function xepPhong({ huongTot }: BatTrachResult) {
  return PHONG.map(({ ten, sao, luuY }) => ({ ten, luuY, huong: sao.map((one) => ({ sao: one, huong: huongTot.find((good) => good.sao === one)!.huong })) }))
}
