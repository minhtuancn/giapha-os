import type { ThienCanEntry, DiaChiEntry } from './types'

export const THIEN_CAN: ThienCanEntry[] = [
  { id: 1, tenCan: 'Giáp', nguHanh: 'Mộc', nguHanhID: 2, vitriDiaBan: 3, amDuong: 1 },
  { id: 2, tenCan: 'Ất', nguHanh: 'Mộc', nguHanhID: 2, vitriDiaBan: 4, amDuong: -1 },
  { id: 3, tenCan: 'Bính', nguHanh: 'Hỏa', nguHanhID: 4, vitriDiaBan: 6, amDuong: 1 },
  { id: 4, tenCan: 'Đinh', nguHanh: 'Hỏa', nguHanhID: 4, vitriDiaBan: 7, amDuong: -1 },
  { id: 5, tenCan: 'Mậu', nguHanh: 'Thổ', nguHanhID: 5, vitriDiaBan: 6, amDuong: 1 },
  { id: 6, tenCan: 'Kỷ', nguHanh: 'Thổ', nguHanhID: 5, vitriDiaBan: 7, amDuong: -1 },
  { id: 7, tenCan: 'Canh', nguHanh: 'Kim', nguHanhID: 1, vitriDiaBan: 9, amDuong: 1 },
  { id: 8, tenCan: 'Tân', nguHanh: 'Kim', nguHanhID: 1, vitriDiaBan: 10, amDuong: -1 },
  { id: 9, tenCan: 'Nhâm', nguHanh: 'Thủy', nguHanhID: 3, vitriDiaBan: 12, amDuong: 1 },
  { id: 10, tenCan: 'Quý', nguHanh: 'Thủy', nguHanhID: 3, vitriDiaBan: 1, amDuong: -1 },
]

export const DIA_CHI: DiaChiEntry[] = [
  { id: 1, tenChi: 'Tý', tenHanh: 'Thủy', menhChu: 'Tham lang', thanChu: 'Linh tinh', amDuong: 1 },
  { id: 2, tenChi: 'Sửu', tenHanh: 'Thổ', menhChu: 'Cự môn', thanChu: 'Thiên tướng', amDuong: -1 },
  { id: 3, tenChi: 'Dần', tenHanh: 'Mộc', menhChu: 'Lộc tồn', thanChu: 'Thiên lương', amDuong: 1 },
  { id: 4, tenChi: 'Mão', tenHanh: 'Mộc', menhChu: 'Văn khúc', thanChu: 'Thiên đồng', amDuong: -1 },
  { id: 5, tenChi: 'Thìn', tenHanh: 'Thổ', menhChu: 'Liêm trinh', thanChu: 'Văn xương', amDuong: 1 },
  { id: 6, tenChi: 'Tỵ', tenHanh: 'Hỏa', menhChu: 'Vũ khúc', thanChu: 'Thiên cơ', amDuong: -1 },
  { id: 7, tenChi: 'Ngọ', tenHanh: 'Hỏa', menhChu: 'Phá quân', thanChu: 'Hỏa tinh', amDuong: 1 },
  { id: 8, tenChi: 'Mùi', tenHanh: 'Thổ', menhChu: 'Vũ khúc', thanChu: 'Thiên tướng', amDuong: -1 },
  { id: 9, tenChi: 'Thân', tenHanh: 'Kim', menhChu: 'Liêm trinh', thanChu: 'Thiên lương', amDuong: 1 },
  { id: 10, tenChi: 'Dậu', tenHanh: 'Kim', menhChu: 'Văn khúc', thanChu: 'Thiên đồng', amDuong: -1 },
  { id: 11, tenChi: 'Tuất', tenHanh: 'Thổ', menhChu: 'Lộc tồn', thanChu: 'Văn xương', amDuong: 1 },
  { id: 12, tenChi: 'Hợi', tenHanh: 'Thủy', menhChu: 'Cự môn', thanChu: 'Thiên cơ', amDuong: -1 },
]
