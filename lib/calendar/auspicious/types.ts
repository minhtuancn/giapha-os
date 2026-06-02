export interface GioHoangDaoResult {
  gio: string
  khung: string
  sao: string
  loai: 'Hoàng Đạo' | 'Hắc Đạo'
}

export interface NgayDanhGia {
  diem: number
  nhanXet: string
}

export interface TuoiQuanHe {
  loai: string
  moTa: string
}
