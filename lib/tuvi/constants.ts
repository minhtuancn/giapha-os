import type { ThienCanEntry, DiaChiEntry } from './types'

export const THIEN_CAN = [
  { id: 1, tenCan: 'Giáp' as const, nguHanh: 'Mộc' as const, nguHanhID: 2, vitriDiaBan: 3, amDuong: 1 as const },
  { id: 2, tenCan: 'Ất' as const, nguHanh: 'Mộc' as const, nguHanhID: 2, vitriDiaBan: 4, amDuong: -1 as const },
  { id: 3, tenCan: 'Bính' as const, nguHanh: 'Hỏa' as const, nguHanhID: 4, vitriDiaBan: 6, amDuong: 1 as const },
  { id: 4, tenCan: 'Đinh' as const, nguHanh: 'Hỏa' as const, nguHanhID: 4, vitriDiaBan: 7, amDuong: -1 as const },
  { id: 5, tenCan: 'Mậu' as const, nguHanh: 'Thổ' as const, nguHanhID: 5, vitriDiaBan: 6, amDuong: 1 as const },
  { id: 6, tenCan: 'Kỷ' as const, nguHanh: 'Thổ' as const, nguHanhID: 5, vitriDiaBan: 7, amDuong: -1 as const },
  { id: 7, tenCan: 'Canh' as const, nguHanh: 'Kim' as const, nguHanhID: 1, vitriDiaBan: 9, amDuong: 1 as const },
  { id: 8, tenCan: 'Tân' as const, nguHanh: 'Kim' as const, nguHanhID: 1, vitriDiaBan: 10, amDuong: -1 as const },
  { id: 9, tenCan: 'Nhâm' as const, nguHanh: 'Thủy' as const, nguHanhID: 3, vitriDiaBan: 12, amDuong: 1 as const },
  { id: 10, tenCan: 'Quý' as const, nguHanh: 'Thủy' as const, nguHanhID: 3, vitriDiaBan: 1, amDuong: -1 as const },
] as const satisfies ThienCanEntry[]

export const DIA_CHI = [
  { id: 1, tenChi: 'Tý' as const, tenHanh: 'Thủy' as const, menhChu: 'Tham lang' as const, thanChu: 'Linh tinh' as const, amDuong: 1 as const },
  { id: 2, tenChi: 'Sửu' as const, tenHanh: 'Thổ' as const, menhChu: 'Cự môn' as const, thanChu: 'Thiên tướng' as const, amDuong: -1 as const },
  { id: 3, tenChi: 'Dần' as const, tenHanh: 'Mộc' as const, menhChu: 'Lộc tồn' as const, thanChu: 'Thiên lương' as const, amDuong: 1 as const },
  { id: 4, tenChi: 'Mão' as const, tenHanh: 'Mộc' as const, menhChu: 'Văn khúc' as const, thanChu: 'Thiên đồng' as const, amDuong: -1 as const },
  { id: 5, tenChi: 'Thìn' as const, tenHanh: 'Thổ' as const, menhChu: 'Liêm trinh' as const, thanChu: 'Văn xương' as const, amDuong: 1 as const },
  { id: 6, tenChi: 'Tỵ' as const, tenHanh: 'Hỏa' as const, menhChu: 'Vũ khúc' as const, thanChu: 'Thiên cơ' as const, amDuong: -1 as const },
  { id: 7, tenChi: 'Ngọ' as const, tenHanh: 'Hỏa' as const, menhChu: 'Phá quân' as const, thanChu: 'Hỏa tinh' as const, amDuong: 1 as const },
  { id: 8, tenChi: 'Mùi' as const, tenHanh: 'Thổ' as const, menhChu: 'Vũ khúc' as const, thanChu: 'Thiên tướng' as const, amDuong: -1 as const },
  { id: 9, tenChi: 'Thân' as const, tenHanh: 'Kim' as const, menhChu: 'Liêm trinh' as const, thanChu: 'Thiên lương' as const, amDuong: 1 as const },
  { id: 10, tenChi: 'Dậu' as const, tenHanh: 'Kim' as const, menhChu: 'Văn khúc' as const, thanChu: 'Thiên đồng' as const, amDuong: -1 as const },
  { id: 11, tenChi: 'Tuất' as const, tenHanh: 'Thổ' as const, menhChu: 'Lộc tồn' as const, thanChu: 'Văn xương' as const, amDuong: 1 as const },
  { id: 12, tenChi: 'Hợi' as const, tenHanh: 'Thủy' as const, menhChu: 'Cự môn' as const, thanChu: 'Thiên cơ' as const, amDuong: -1 as const },
] as const satisfies DiaChiEntry[]

export function getThienCan(id: number): ThienCanEntry | undefined {
  return THIEN_CAN.find(t => t.id === id)
}

export function getDiaChi(id: number): DiaChiEntry | undefined {
  return DIA_CHI.find(d => d.id === id)
}

export function getDiaChiByName(name: string): DiaChiEntry | undefined {
  return DIA_CHI.find(d => d.tenChi === name)
}
