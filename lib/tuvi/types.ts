export type NguHanh = 'Kim' | 'Mộc' | 'Thủy' | 'Hỏa' | 'Thổ'
export type GioiTinh = 1 | -1 // 1 = Nam, -1 = Nữ
export type ChiName = 'Tý' | 'Sửu' | 'Dần' | 'Mão' | 'Thìn' | 'Tỵ' | 'Ngọ' | 'Mùi' | 'Thân' | 'Dậu' | 'Tuất' | 'Hợi'

export interface ThienCanEntry {
  id: number
  tenCan: string
  nguHanh: NguHanh
  nguHanhID: number
  vitriDiaBan: number
  amDuong: 1 | -1
}

export interface DiaChiEntry {
  id: number
  tenChi: string
  tenHanh: NguHanh
  menhChu: string
  thanChu: string
  amDuong: 1 | -1
}

export interface SaoDef {
  id: number
  tenSao: string
  nguHanh: NguHanh
  loai: number
  phuongVi: string
  amDuong: 1 | -1
}

export interface SaoTrongCung {
  id: number
  ten: string
  nguHanh: NguHanh
  trangThai: 'V' | 'M' | 'Đ' | 'B' | 'H' | ''
}

export interface Cung {
  id: number
  /** 1 = Tý ... 12 = Hợi: its fixed place on the sheet. */
  viTri: number
  ten: string
  chi: ChiName
  nguHanh: NguHanh
  sao: SaoTrongCung[]
  daiHan: string
  tieuHan: string
  coTuan: boolean
  coTriet: boolean
  laThan: boolean
}

export interface ThongTinCaNhan {
  hoTen: string
  ngaySinhDuong: string
  ngaySinhAm: string
  gioSinh: number
  gioiTinh: GioiTinh
  canNam: number
  chiNam: number
  menhCuc: string
  cucSo: number
  menhChu: string
  thanChu: string
  amDuong: string
  amDuongMenh: string
  banMenh: string
  sinhKhac: string
}

export interface LaSoData {
  info: ThongTinCaNhan
  palaces: Cung[]
}

export interface SoSanhData {
  chart1: LaSoData
  chart2: LaSoData
  compatibility: {
    menh: string
    canChi: string
    phuThe: string
    overall: string
    aiAnalysis?: string
  }
}
