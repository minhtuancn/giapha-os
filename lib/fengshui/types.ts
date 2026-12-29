import type { DuNien } from './batTrach'

export interface CungPhiResult {
  id: number
  ten: string
  nhom: 'Đông tứ mệnh' | 'Tây tứ mệnh'
}

export interface HuongDanhGia {
  huong: string
  degree: number
  sao: DuNien
  diem: number
  loai: 'tốt' | 'xấu'
  yNghia: string
}

export interface BatTrachResult {
  namSinh: number
  gioiTinh: string
  cungPhi: CungPhiResult
  huongTot: HuongDanhGia[]
  huongXau: HuongDanhGia[]
}

export interface Son24Result {
  degree: number
  son: string
  huongChinh: string
  batQuai: string
}
