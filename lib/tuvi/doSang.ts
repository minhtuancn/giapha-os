/**
 * How bright each of the fourteen main stars is, from Tý to Hợi, after the
 * tables of Thái Thứ Lang: M miếu, V vượng, Đ đắc, B bình, H hãm.
 */
const DO_SANG: Record<number, string> = {
  1: 'BĐMBVMMĐMBVB', // Tử Vi
  2: 'VĐVHMHVĐVHMH', // Liêm Trinh
  3: 'VHMĐHĐHHMHHĐ', // Thiên Đồng
  4: 'VMVĐMHVMVĐMH', // Vũ Khúc
  5: 'HĐVVVMMĐHHHH', // Thái Dương
  6: 'ĐĐHMMVĐĐVMMH', // Thiên Cơ
  7: 'MBMBVĐMĐMBVĐ', // Thiên Phủ
  8: 'VĐHHHHHĐVMMM', // Thái Âm
  9: 'HMĐHVHHMĐHVH', // Tham Lang
  10: 'VHVMHHVHĐMHĐ', // Cự Môn
  11: 'VĐMHVĐVĐMHVĐ', // Thiên Tướng
  12: 'VĐVVMHMĐVHMH', // Thiên Lương
  13: 'MĐMHHVMĐMHHV', // Thất Sát
  14: 'MVHHĐHMVHHĐH', // Phá Quân
}

/** `viTri`: 1 = Tý ... 12 = Hợi. Empty for the minor stars. */
export const doSang = (saoId: number, viTri: number) => DO_SANG[saoId]?.[viTri - 1] ?? ''
