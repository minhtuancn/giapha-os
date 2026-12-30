import type { DuNien } from './batTrach'
import type { BatTrachResult } from './types'

/** Where each part of a house does best, by the eight stars; what to mind there is in the messages (`fengShui.rooms`). */
const PHONG: Array<{ key: string; ten: string; sao: DuNien[] }> = [
  { key: 'door', ten: 'Cửa chính, cổng', sao: ['Sinh Khí', 'Diên Niên', 'Thiên Y'] },
  { key: 'altar', ten: 'Bàn thờ', sao: ['Phục Vị', 'Diên Niên', 'Thiên Y'] },
  { key: 'kitchen', ten: 'Bếp', sao: ['Thiên Y', 'Sinh Khí', 'Diên Niên'] },
  { key: 'bed', ten: 'Giường ngủ', sao: ['Diên Niên', 'Thiên Y', 'Phục Vị'] },
  { key: 'desk', ten: 'Bàn làm việc, bàn học', sao: ['Sinh Khí', 'Phục Vị', 'Thiên Y'] },
]

/** For each part of the house the directions to choose, best first. */
export function xepPhong({ huongTot }: BatTrachResult) {
  return PHONG.map(({ key, ten, sao }) => ({ key, ten, huong: sao.map((one) => ({ sao: one, huong: huongTot.find((good) => good.sao === one)!.huong })) }))
}
