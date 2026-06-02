import { DiaBan } from './diaban'
import { nguHanh, nguHanhNapAm, ngayThangNamCanChi, sinhKhac, canChiNgay } from './amduong'
import { THIEN_CAN, DIA_CHI } from './constants'
import { solar2lunar } from './calendar'
import { jdFromDate } from './calendar'
import type { GioiTinh } from './types'

export interface ThienBanMeta {
  hoTen: string
  ngaySinhDuong: string
  ngaySinhAm: string
  thangSinhAm: number
  namSinhAm: number
  chiGioSinh: string
  canGioSinh: string
  gioiTinh: GioiTinh
  namNu: string
  canNam: number
  chiNam: number
  canNamTen: string
  chiNamTen: string
  canNgayTen: string
  chiNgayTen: string
  amDuongNamSinh: string
  amDuongMenh: string
  hanhCuc: string
  tenCuc: string
  menhChu: string
  thanChu: string
  banMenh: string
  sinhKhac: string
}

export function buildThienBanMeta(
  hoTen: string, ngay: number, thang: number, nam: number,
  gio: number, gioiTinh: GioiTinh, diaBan: DiaBan, duongLich = true, timeZone = 7
): ThienBanMeta {
  let ngayAm = ngay, thangAm = thang, namAm = nam
  if (duongLich) {
    const lunar = solar2lunar(ngay, thang, nam, timeZone)
    ngayAm = lunar.day; thangAm = lunar.month; namAm = lunar.year
  }

  const { canNam, chiNam } = ngayThangNamCanChi(ngayAm, thangAm, namAm)
  const { canNgay, chiNgay } = canChiNgay(ngay, thang, nam)

  const canNamEntry = THIEN_CAN[canNam - 1]
  const chiNamEntry = DIA_CHI[chiNam - 1]

  const chiGio = Math.ceil(gio / 2) + 1 > 12 ? Math.ceil(gio / 2) + 1 - 12 : Math.ceil(gio / 2) + 1
  const jd = jdFromDate(ngay, thang, nam)
  let canGioId = ((jd - 1) * 2 % 10 + chiGio) % 10
  if (canGioId === 0) canGioId = 10
  const canGioEntry = THIEN_CAN[canGioId - 1]

  const cuc = nguHanhNapAm(diaBan.cungMenh, canNam)
  const cucInfo = nguHanh(cuc)
  const hanhCucId = cucInfo.id

  const banMenh = nguHanhNapAm(chiNam, canNam)
  const menhId = nguHanh(banMenh).id
  const sikhac = sinhKhac(menhId, hanhCucId)

  const cungAmDuong = (diaBan.cungMenh % 2 === 1) ? 1 : -1

  return {
    hoTen,
    ngaySinhDuong: `${ngay}/${thang}/${nam}`,
    ngaySinhAm: `${ngayAm}/${thangAm}/${namAm}`,
    thangSinhAm: thangAm,
    namSinhAm: namAm,
    chiGioSinh: chiNamEntry?.tenChi || '',
    canGioSinh: canGioEntry ? `${canGioEntry.tenCan} ${chiNamEntry?.tenChi || ''}` : '',
    gioiTinh,
    namNu: gioiTinh === 1 ? 'Nam' : 'Nữ',
    canNam,
    chiNam,
    canNamTen: canNamEntry?.tenCan || '',
    chiNamTen: chiNamEntry?.tenChi || '',
    canNgayTen: `${THIEN_CAN[canNgay - 1]?.tenCan || ''} ${DIA_CHI[chiNgay - 1]?.tenChi || ''}`,
    chiNgayTen: DIA_CHI[chiNgay - 1]?.tenChi || '',
    amDuongNamSinh: (chiNam % 2 === 1) ? 'Dương' : 'Âm',
    amDuongMenh: (cungAmDuong * gioiTinh === 1) ? 'Âm dương thuận lý' : 'Âm dương nghịch lý',
    hanhCuc: hanhCucId.toString(),
    tenCuc: cucInfo.tenCuc,
    menhChu: chiNamEntry?.menhChu || '',
    thanChu: chiNamEntry?.thanChu || '',
    banMenh: nguHanhNapAm(chiNam, canNam),
    sinhKhac: typeof sikhac === 'number'
      ? (sikhac === 1 ? 'Bản Mệnh sinh Cục' : sikhac === -1 ? 'Cục khắc Bản Mệnh' : 'Cục hòa Bản Mệnh')
      : (sikhac === '1j' ? 'Cục sinh Bản mệnh' : 'Bản Mệnh khắc Cục'),
  }
}
