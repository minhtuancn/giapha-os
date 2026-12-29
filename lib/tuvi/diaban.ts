import { DIA_CHI } from './constants'
import { dichCung } from './amduong'
import { doSang } from './doSang'
import type { Cung, NguHanh, ChiName } from './types'

const HANH_CUNG: (NguHanh | null)[] = [
  null, 'Thủy', 'Thổ', 'Mộc', 'Mộc', 'Thổ', 'Hỏa', 'Hỏa', 'Thổ', 'Kim', 'Kim', 'Thổ', 'Thủy',
]

export class CungDiaBan {
  cungSo: number
  hanhCung: NguHanh
  sao: { id: number; ten: string; nguHanh: NguHanh; trangThai: string }[] = []
  coTuan = false
  coTriet = false
  laThan = false
  daiHan = ''
  tieuHan = ''
  ten: ChiName

  constructor(cungID: number) {
    this.cungSo = cungID
    this.hanhCung = HANH_CUNG[cungID] || 'Thổ'
    this.ten = (DIA_CHI[cungID - 1]?.tenChi || 'Tý') as ChiName
  }

  themSao(id: number, ten: string, nguHanh: NguHanh, trangThai = ''): void {
    this.sao.push({ id, ten, nguHanh, trangThai })
  }
}

export class DiaBan {
  thangSinh: number
  gioSinh: number
  cungMenh!: number
  cungThan!: number
  cungNoboc!: number
  cungTatAch!: number
  thanhNhiCung: CungDiaBan[]

  constructor(thangSinhAm: number, gioSinhAm: number) {
    this.thangSinh = thangSinhAm
    this.gioSinh = gioSinhAm
    this.thanhNhiCung = Array.from({ length: 13 }, (_, i) => new CungDiaBan(i))
    this.nhapCungChu()
    this.nhapCungThan()
  }

  private nhapCungChu(): void {
    this.cungMenh = dichCung(3, this.thangSinh - 1, -this.gioSinh + 1)
    this.cungThan = dichCung(3, this.thangSinh - 1, this.gioSinh - 1)
    this.cungNoboc = dichCung(this.cungMenh, 5)
    this.cungTatAch = dichCung(this.cungMenh, 7)
  }

  private nhapCungThan(): void {
    this.thanhNhiCung[this.cungThan].laThan = true
  }

  get cungPhuMau(): number { return dichCung(this.cungMenh, 1) }
  get cungPhucDuc(): number { return dichCung(this.cungMenh, 2) }
  get cungDienTrach(): number { return dichCung(this.cungMenh, 3) }
  get cungQuanLoc(): number { return dichCung(this.cungMenh, 4) }
  get cungThienDi(): number { return dichCung(this.cungMenh, 6) }
  get cungTaiBach(): number { return dichCung(this.cungMenh, 8) }
  get cungTuTuc(): number { return dichCung(this.cungMenh, 9) }
  get cungTheThiep(): number { return dichCung(this.cungMenh, 10) }
  get cungHuynhDe(): number { return dichCung(this.cungMenh, 11) }

  nhapSao(viTri: number, id: number, ten: string, nguHanh: NguHanh, trangThai = ''): void {
    this.thanhNhiCung[viTri].themSao(id, ten, nguHanh, trangThai)
  }

  nhapDaiHan(cucSo: number, amDuong: number): void {
    let start = this.cungMenh
    for (let i = 0; i < 12; i++) {
      const tuoiDau = cucSo + i * 10
      const tuoiCuoi = tuoiDau + 9
      this.thanhNhiCung[start].daiHan = `${tuoiDau}-${tuoiCuoi}`
      start = amDuong >= 0 ? dichCung(start, 1) : dichCung(start, -1)
    }
  }

  nhapTieuHan(khoiHan: number, gioiTinh: number, chiNam: number): void {
    let cungHT = khoiHan
    for (let i = 1; i <= 12; i++) {
      this.thanhNhiCung[cungHT].tieuHan = DIA_CHI[(chiNam + i - 2) % 12]!.tenChi
      cungHT = gioiTinh >= 0 ? dichCung(cungHT, 1) : dichCung(cungHT, -1)
    }
  }

  anTuan(viTri1: number, viTri2: number): void {
    if (viTri1 >= 1 && viTri1 <= 12) this.thanhNhiCung[viTri1].coTuan = true
    if (viTri2 >= 1 && viTri2 <= 12) this.thanhNhiCung[viTri2].coTuan = true
  }

  anTriet(viTri1: number, viTri2: number): void {
    if (viTri1 >= 1 && viTri1 <= 12) this.thanhNhiCung[viTri1].coTriet = true
    if (viTri2 >= 1 && viTri2 <= 12) this.thanhNhiCung[viTri2].coTriet = true
  }

  toJson(): Cung[] {
    const TEN_CUNG = ['', 'Mệnh', 'Phụ Mẫu', 'Phúc Đức', 'Điền Trạch', 'Quan Lộc', 'Nô Bộc', 'Thiên Di', 'Tật Ách', 'Tài Bạch', 'Tử Tức', 'Phu Thê', 'Huynh Đệ']
    const namedOrder = [
      this.cungMenh, this.cungPhuMau, this.cungPhucDuc, this.cungDienTrach,
      this.cungQuanLoc, this.cungNoboc, this.cungThienDi, this.cungTatAch,
      this.cungTaiBach, this.cungTuTuc, this.cungTheThiep, this.cungHuynhDe,
    ]
    return namedOrder.map((pos, idx) => {
      const c = this.thanhNhiCung[pos]
      return {
        id: idx + 1,
        viTri: pos,
        ten: TEN_CUNG[idx + 1] || '',
        chi: c.ten,
        nguHanh: c.hanhCung,
        sao: c.sao.map(s => ({
          id: s.id,
          ten: s.ten,
          nguHanh: s.nguHanh,
          trangThai: (s.trangThai || doSang(s.id, pos)) as 'V' | 'M' | 'Đ' | 'B' | 'H' | '',
        })),
        daiHan: c.daiHan,
        tieuHan: c.tieuHan,
        coTuan: c.coTuan,
        coTriet: c.coTriet,
        laThan: c.laThan,
      }
    })
  }
}
