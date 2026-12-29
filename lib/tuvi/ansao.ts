import { DiaBan } from './diaban'
import { lunar2solar, solar2lunar } from './calendar'
import {
  dichCung, nguHanh, nguHanhNapAm, ngayThangNamCanChi, timTuVi, timCuc,
  timTrangSinh, timHoaLinh, timThienKhoi, timThienQuanThienPhuc,
  timCoThan, timThienMa, timPhaToai, timTriet, timLuuTru, sinhKhac,
} from './amduong'
import { THIEN_CAN, DIA_CHI } from './constants'
import type { LaSoData, ThongTinCaNhan, GioiTinh } from './types'

/** The chart of a birth. `gio` is the hour of the clock, 0 to 23, for lunar dates too. */
export function lapLaSo(params: {
  hoTen: string
  ngay: number
  thang: number
  nam: number
  gio: number
  gioiTinh: GioiTinh
  /** The date is a solar one; otherwise lunar. */
  duongLich?: boolean
  thangNhuan?: boolean
}): LaSoData {
  const { hoTen, gioiTinh, gio, duongLich = true, thangNhuan = false } = params
  const { ngay, thang, nam } = params
  const duong = duongLich ? { day: ngay, month: thang, year: nam } : lunar2solar(ngay, thang, nam, thangNhuan)
  // The hour of Tý begins the next day at 23.
  const tinh = new Date(Date.UTC(duong.year, duong.month - 1, duong.day + (gio === 23 ? 1 : 0)))
  const { day: ngayAm, month: thangAm, year: namAm } = solar2lunar(tinh.getUTCDate(), tinh.getUTCMonth() + 1, tinh.getUTCFullYear())

  // Compute Can Chi
  const { canNam, chiNam } = ngayThangNamCanChi(ngayAm, thangAm, namAm)
  const canNamEntry = THIEN_CAN[canNam - 1]
  const chiNamEntry = DIA_CHI[chiNam - 1]
  const amDuongNamSinh = canNamEntry.amDuong

  // Giờ sinh → Chi giờ (1-12)
  // Giờ Tây: Tý(23-1)=1, Sửu(1-3)=2, Dần(3-5)=3, Mão(5-7)=4, Thìn(7-9)=5, Tỵ(9-11)=6,
  // Ngọ(11-13)=7, Mùi(13-15)=8, Thân(15-17)=9, Dậu(17-19)=10, Tuất(19-21)=11, Hợi(21-23)=12
  const chiGio = Math.floor((gio + 1) / 2) % 12 + 1

  // Initialize Địa Bàn
  const diaBan = new DiaBan(thangAm, chiGio)

  // Find Mệnh + Cục
  const hanhCuc = timCuc(diaBan.cungMenh, canNam)
  const cucInfo = nguHanh(hanhCuc)
  const cucSo = cucInfo.cuc

  // Đại hạn
  diaBan.nhapDaiHan(cucSo, gioiTinh * amDuongNamSinh)

  // Tiểu hạn
  const khoiHan = dichCung(11, -3 * (chiNam - 1))
  diaBan.nhapTieuHan(khoiHan, gioiTinh, chiNam)

  // ========================
  // AN SAO TỬ VI
  // ========================

  // 1. Tử Vi tinh hệ (6 chính tinh)
  const viTriTuVi = timTuVi(cucSo, ngayAm)
  diaBan.nhapSao(viTriTuVi, 1, 'Tử Vi', 'Thổ')
  diaBan.nhapSao(dichCung(viTriTuVi, 4), 2, 'Liêm Trinh', 'Hỏa')
  diaBan.nhapSao(dichCung(viTriTuVi, 7), 3, 'Thiên Đồng', 'Thủy')
  diaBan.nhapSao(dichCung(viTriTuVi, 8), 4, 'Vũ Khúc', 'Kim')
  diaBan.nhapSao(dichCung(viTriTuVi, 9), 5, 'Thái Dương', 'Hỏa')
  diaBan.nhapSao(dichCung(viTriTuVi, 11), 6, 'Thiên Cơ', 'Mộc')

  // 2. Thiên Phủ tinh hệ (8 chính tinh)
  const viTriThienPhu = dichCung(3, 3 - viTriTuVi)
  diaBan.nhapSao(viTriThienPhu, 7, 'Thiên Phủ', 'Thổ')
  diaBan.nhapSao(dichCung(viTriThienPhu, 1), 8, 'Thái Âm', 'Thủy')
  diaBan.nhapSao(dichCung(viTriThienPhu, 2), 9, 'Tham Lang', 'Thủy')
  diaBan.nhapSao(dichCung(viTriThienPhu, 3), 10, 'Cự Môn', 'Thủy')
  diaBan.nhapSao(dichCung(viTriThienPhu, 4), 11, 'Thiên Tướng', 'Thủy')
  diaBan.nhapSao(dichCung(viTriThienPhu, 5), 12, 'Thiên Lương', 'Mộc')
  diaBan.nhapSao(dichCung(viTriThienPhu, 6), 13, 'Thất Sát', 'Kim')
  diaBan.nhapSao(dichCung(viTriThienPhu, 10), 14, 'Phá Quân', 'Thủy')

  // 3. Vòng Lộc Tồn (12 sao)
  const viTriLocTon = canNamEntry.vitriDiaBan
  diaBan.nhapSao(viTriLocTon, 50, 'Lộc Tồn', 'Thổ')
  const amDuongNamNu = gioiTinh * amDuongNamSinh
  const locTonPhu = [
    { id: 51, ten: 'Bác Sỹ', offset: 0 },
    { id: 52, ten: 'Lực Sĩ', offset: 1 },
    { id: 53, ten: 'Thanh Long', offset: 2 },
    { id: 54, ten: 'Tiểu Hao', offset: 3 },
    { id: 55, ten: 'Tướng Quân', offset: 4 },
    { id: 56, ten: 'Tấu Thư', offset: 5 },
    { id: 57, ten: 'Phi Liêm', offset: 6 },
    { id: 58, ten: 'Hỷ Thần', offset: 7 },
    { id: 59, ten: 'Bệnh Phù', offset: 8 },
    { id: 60, ten: 'Đại Hao', offset: 9 },
    { id: 61, ten: 'Phục Binh', offset: 10 },
    { id: 62, ten: 'Quan Phủ', offset: 11 },
  ]
  for (const pt of locTonPhu) {
    const viTri = dichCung(viTriLocTon, pt.offset * amDuongNamNu)
    diaBan.nhapSao(viTri, pt.id, pt.ten, 'Thổ')
  }

  // 4. Vòng Thái Tuế (12 sao Địa Chi)
  const dcStars = [
    { id: 100, ten: 'Thái Tuế', offset: 0 },
    { id: 101, ten: 'Thiếu Dương', offset: 1 },
    { id: 102, ten: 'Tang Môn', offset: 2 },
    { id: 103, ten: 'Thiếu Âm', offset: 3 },
    { id: 104, ten: 'Quan Phù', offset: 4 },
    { id: 105, ten: 'Tử Phù', offset: 5 },
    { id: 106, ten: 'Tuế Phá', offset: 6 },
    { id: 107, ten: 'Long Đức', offset: 7 },
    { id: 108, ten: 'Bạch Hổ', offset: 8 },
    { id: 109, ten: 'Phúc Đức', offset: 9 },
    { id: 110, ten: 'Điếu Khách', offset: 10 },
    { id: 111, ten: 'Trực Phù', offset: 11 },
  ]
  for (const s of dcStars) {
    diaBan.nhapSao(dichCung(chiNam, s.offset), s.id, s.ten, 'Thổ')
  }

  // 5. Vòng Tràng Sinh (12 sao)
  const viTriTrangSinh = timTrangSinh(cucSo)
  const tsStars = [
    { id: 150, ten: 'Tràng Sinh', offset: 0 },
    { id: 151, ten: 'Mộc Dục', offset: 1 },
    { id: 152, ten: 'Quan Đới', offset: 2 },
    { id: 153, ten: 'Lâm Quan', offset: 3 },
    { id: 154, ten: 'Đế Vượng', offset: 4 },
    { id: 155, ten: 'Suy', offset: 5 },
    { id: 156, ten: 'Bệnh', offset: 6 },
    { id: 157, ten: 'Tử', offset: 7 },
    { id: 158, ten: 'Mộ', offset: 8 },
    { id: 159, ten: 'Tuyệt', offset: 9 },
    { id: 160, ten: 'Thai', offset: 10 },
    { id: 161, ten: 'Dưỡng', offset: 11 },
  ]
  for (const s of tsStars) {
    diaBan.nhapSao(dichCung(viTriTrangSinh, s.offset * amDuongNamNu), s.id, s.ten, 'Thổ')
  }

  // 6. Sao đôi: Kình Dương / Đà La
  diaBan.nhapSao(dichCung(viTriLocTon, 1), 200, 'Kình Dương', 'Kim')
  diaBan.nhapSao(dichCung(viTriLocTon, -1), 201, 'Đà La', 'Hỏa')

  // 7. Không - Kiếp
  const viTriDiaKiep = dichCung(11, chiGio)
  diaBan.nhapSao(viTriDiaKiep, 202, 'Địa Kiếp', 'Hỏa')
  diaBan.nhapSao(dichCung(12, 12 - viTriDiaKiep), 203, 'Địa Không', 'Hỏa')

  // 8. Hỏa Tinh - Linh Tinh
  const [viTriHoaTinh, viTriLinhTinh] = timHoaLinh(chiNam, chiGio, gioiTinh, amDuongNamSinh)
  diaBan.nhapSao(viTriHoaTinh, 204, 'Hỏa Tinh', 'Hỏa')
  diaBan.nhapSao(viTriLinhTinh, 205, 'Linh Tinh', 'Hỏa')

  // 9. Long Trì - Phượng Các
  const viTriLongTri = dichCung(5, chiNam - 1)
  diaBan.nhapSao(viTriLongTri, 206, 'Long Trì', 'Thủy')
  diaBan.nhapSao(dichCung(2, 2 - viTriLongTri), 207, 'Phượng Các', 'Mộc')

  // 10. Tả Phù - Hữu Bật
  const viTriTaPhu = dichCung(5, thangAm - 1)
  const viTriHuuBat = dichCung(2, 2 - viTriTaPhu)
  diaBan.nhapSao(viTriTaPhu, 208, 'Tả Phù', 'Thổ')
  diaBan.nhapSao(viTriHuuBat, 209, 'Hữu Bật', 'Thổ')

  // 11. Văn Xương - Văn Khúc
  const viTriVanKhuc = dichCung(5, chiGio - 1)
  const viTriVanXuong = dichCung(2, 2 - viTriVanKhuc)
  diaBan.nhapSao(viTriVanKhuc, 210, 'Văn Khúc', 'Thủy')
  diaBan.nhapSao(viTriVanXuong, 211, 'Văn Xương', 'Kim')

  // 12. Tam Thai - Bát Tọa
  const viTriTamThai = dichCung(5, thangAm + ngayAm - 2)
  diaBan.nhapSao(viTriTamThai, 212, 'Tam Thai', 'Mộc')
  diaBan.nhapSao(dichCung(2, 2 - viTriTamThai), 213, 'Bát Tọa', 'Kim')

  // 13. Ân Quang - Thiên Quý
  const viTriAnQuang = dichCung(viTriVanXuong, ngayAm - 2)
  diaBan.nhapSao(viTriAnQuang, 214, 'Ân Quang', 'Mộc')
  diaBan.nhapSao(dichCung(2, 2 - viTriAnQuang), 215, 'Thiên Quý', 'Thủy')

  // 14. Thiên Khôi - Thiên Việt
  const viTriThienKhoi = timThienKhoi(canNam)
  diaBan.nhapSao(viTriThienKhoi, 216, 'Thiên Khôi', 'Hỏa')
  diaBan.nhapSao(dichCung(5, 5 - viTriThienKhoi), 217, 'Thiên Việt', 'Hỏa')

  // 15. Thiên Hư - Thiên Khốc
  diaBan.nhapSao(dichCung(7, chiNam - 1), 218, 'Thiên Hư', 'Kim')
  diaBan.nhapSao(dichCung(7, -chiNam + 1), 219, 'Thiên Khốc', 'Kim')

  // 16. Thiên Tài - Thiên Thọ
  diaBan.nhapSao(dichCung(diaBan.cungMenh, chiNam - 1), 220, 'Thiên Tài', 'Thổ')
  diaBan.nhapSao(dichCung(diaBan.cungThan, chiNam - 1), 221, 'Thiên Thọ', 'Thủy')

  // 17. Hồng Loan - Thiên Hỷ
  const viTriHongLoan = dichCung(4, -chiNam + 1)
  diaBan.nhapSao(viTriHongLoan, 222, 'Hồng Loan', 'Thủy')
  diaBan.nhapSao(dichCung(viTriHongLoan, 6), 223, 'Thiên Hỷ', 'Thủy')

  // 18. Thiên Quan - Thiên Phúc
  const [viTriQuan, viTriPhuc] = timThienQuanThienPhuc(canNam)
  diaBan.nhapSao(viTriQuan, 224, 'Thiên Quan', 'Mộc')
  diaBan.nhapSao(viTriPhuc, 225, 'Thiên Phúc', 'Mộc')

  // 19. Thiên Hình - Thiên Y
  const viTriThienHinh = dichCung(10, thangAm - 1)
  diaBan.nhapSao(viTriThienHinh, 226, 'Thiên Hình', 'Hỏa')
  diaBan.nhapSao(dichCung(viTriThienHinh, 4), 227, 'Thiên Y', 'Mộc')

  // 20. Cô Thần - Quả Tú
  const viTriCoThan = timCoThan(chiNam)
  diaBan.nhapSao(viTriCoThan, 228, 'Cô Thần', 'Kim')
  diaBan.nhapSao(dichCung(viTriCoThan, -4), 229, 'Quả Tú', 'Kim')

  // 21. Đẩu Quân
  diaBan.nhapSao(dichCung(chiNam, -thangAm + chiGio), 230, 'Đẩu Quân', 'Hỏa')

  // 22. Thai Phụ - Phong Cáo
  diaBan.nhapSao(dichCung(viTriVanKhuc, 2), 231, 'Thai Phụ', 'Thủy')
  diaBan.nhapSao(dichCung(viTriVanKhuc, -2), 232, 'Phong Cáo', 'Hỏa')

  // 23. Thiên Giải - Địa Giải
  diaBan.nhapSao(dichCung(9, 2 * thangAm - 2), 233, 'Thiên Giải', 'Thủy')
  diaBan.nhapSao(dichCung(viTriTaPhu, 3), 234, 'Địa Giải', 'Mộc')

  // 24. Thiên La - Địa Võng
  diaBan.nhapSao(5, 235, 'Thiên La', 'Mộc')
  diaBan.nhapSao(11, 236, 'Địa Võng', 'Thổ')

  // 25. Thiên Thương - Thiên Sứ
  diaBan.nhapSao(diaBan.cungNoboc, 237, 'Thiên Thương', 'Kim')
  diaBan.nhapSao(diaBan.cungTatAch, 238, 'Thiên Sứ', 'Hỏa')

  // 26-29. Thiên Mã, Hoa Cái, Kiếp Sát, Đào Hoa
  const viTriThienMa = timThienMa(chiNam)
  diaBan.nhapSao(viTriThienMa, 239, 'Thiên Mã', 'Hỏa')
  diaBan.nhapSao(dichCung(viTriThienMa, 2), 240, 'Hoa Cái', 'Mộc')
  diaBan.nhapSao(dichCung(viTriThienMa, 3), 241, 'Kiếp Sát', 'Hỏa')
  diaBan.nhapSao(dichCung(viTriThienMa, 7), 242, 'Đào Hoa', 'Mộc')

  // 30. Phá Toái
  diaBan.nhapSao(timPhaToai(chiNam), 243, 'Phá Toái', 'Kim')

  // 31. Lưu Hà - Thiên Trù
  const [viTriLuuHa, viTriThienTru] = timLuuTru(canNam)
  diaBan.nhapSao(viTriLuuHa, 244, 'Lưu Hà', 'Thủy')
  diaBan.nhapSao(viTriThienTru, 245, 'Thiên Trù', 'Hỏa')

  // Further stars that follow the ones above
  diaBan.nhapSao(dichCung(viTriThienHinh, 4), 246, 'Thiên Riêu', 'Thủy')
  diaBan.nhapSao(dichCung(chiNam, 1), 247, 'Thiên Không', 'Hỏa')
  diaBan.nhapSao(dichCung(10, chiNam - 1), 248, 'Thiên Đức', 'Hỏa')
  diaBan.nhapSao(dichCung(6, chiNam - 1), 249, 'Nguyệt Đức', 'Hỏa')
  diaBan.nhapSao(dichCung(2, 2 - viTriLongTri), 250, 'Giải Thần', 'Mộc')
  diaBan.nhapSao(dichCung(viTriLocTon, 8), 251, 'Quốc Ấn', 'Thổ')
  diaBan.nhapSao(dichCung(viTriLocTon, -7), 252, 'Đường Phù', 'Mộc')

  // 32. TỨ HÓA
  // Tứ Hóa mapping: each canNam has (loc, quyen, khoa, ky) cung positions
  // Note: for stars that are phụ tinh (Văn Khúc, Văn Xương, Hữu Bật),
  // we use their cung positions (viTriVanKhuc, viTriVanXuong, viTriHuuBat)
  const hoaMap: Record<number, { loc: number; quyen: number; khoa: number; ky: number }> = {
    1:  { loc: dichCung(viTriTuVi, 4), quyen: dichCung(viTriThienPhu, 10), khoa: dichCung(viTriTuVi, 8), ky: dichCung(viTriTuVi, 9) },
    2:  { loc: dichCung(viTriTuVi, 11), quyen: dichCung(viTriThienPhu, 5), khoa: viTriTuVi, ky: dichCung(viTriThienPhu, 1) },
    3:  { loc: dichCung(viTriTuVi, 7), quyen: dichCung(viTriTuVi, 11), khoa: viTriVanXuong, ky: dichCung(viTriTuVi, 4) },
    4:  { loc: dichCung(viTriThienPhu, 1), quyen: dichCung(viTriTuVi, 7), khoa: dichCung(viTriTuVi, 11), ky: dichCung(viTriThienPhu, 3) },
    5:  { loc: dichCung(viTriThienPhu, 2), quyen: dichCung(viTriThienPhu, 1), khoa: viTriHuuBat, ky: dichCung(viTriTuVi, 11) },
    6:  { loc: dichCung(viTriTuVi, 8), quyen: dichCung(viTriThienPhu, 2), khoa: dichCung(viTriThienPhu, 5), ky: viTriVanKhuc },
    7:  { loc: dichCung(viTriTuVi, 9), quyen: dichCung(viTriTuVi, 8), khoa: dichCung(viTriTuVi, 7), ky: dichCung(viTriThienPhu, 1) },
    8:  { loc: dichCung(viTriThienPhu, 3), quyen: dichCung(viTriTuVi, 9), khoa: viTriVanKhuc, ky: viTriVanXuong },
    9:  { loc: dichCung(viTriThienPhu, 5), quyen: viTriTuVi, khoa: viTriThienPhu, ky: dichCung(viTriTuVi, 8) },
    10: { loc: dichCung(viTriThienPhu, 10), quyen: dichCung(viTriThienPhu, 3), khoa: dichCung(viTriThienPhu, 1), ky: dichCung(viTriThienPhu, 2) },
  }

  const hoa = hoaMap[canNam]
  if (hoa) {
    diaBan.nhapSao(hoa.loc, 300, 'Hóa Lộc', 'Hỏa')
    diaBan.nhapSao(hoa.quyen, 301, 'Hóa Quyền', 'Mộc')
    diaBan.nhapSao(hoa.khoa, 302, 'Hóa Khoa', 'Thủy')
    diaBan.nhapSao(hoa.ky, 303, 'Hóa Kỵ', 'Thổ')
  }

  // 33. Tuần - Triệt
  const tuanEnd = dichCung(chiNam, 10 - canNam)
  const tuan1 = dichCung(tuanEnd, 1)
  const tuan2 = dichCung(tuanEnd, 2)
  diaBan.anTuan(tuan1, tuan2)

  const [triet1, triet2] = timTriet(canNam)
  diaBan.anTriet(triet1, triet2)

  // ========================
  // BUILD INFO
  // ========================
  const menhCuc = nguHanh(hanhCuc)
  const banMenh = nguHanhNapAm(chiNam, canNam)
  const menhId = nguHanh(banMenh).id
  const sikhac = sinhKhac(menhId, menhCuc.id)

  const info: ThongTinCaNhan = {
    hoTen,
    ngaySinhDuong: `${duong.day}/${duong.month}/${duong.year}`,
    ngaySinhAm: `${ngayAm}/${thangAm}/${namAm}`,
    gioSinh: chiGio,
    gioiTinh,
    canNam,
    chiNam,
    menhCuc: menhCuc.tenCuc,
    cucSo,
    menhChu: chiNamEntry.menhChu,
    thanChu: chiNamEntry.thanChu,
    amDuong: (chiNam % 2 === 1) ? 'Dương' : 'Âm',
    amDuongMenh: diaBan.cungMenh % 2 === chiNam % 2 ? 'Âm dương thuận lý' : 'Âm dương nghịch lý',
    banMenh,
    sinhKhac: { '1': 'Bản mệnh sinh cục', '-1': 'Bản mệnh khắc cục', '1j': 'Cục sinh bản mệnh', '-1j': 'Cục khắc bản mệnh', '0': 'Bản mệnh và cục cùng hành' }[String(sikhac)] ?? '',
  }

  return { info, palaces: diaBan.toJson() }
}
