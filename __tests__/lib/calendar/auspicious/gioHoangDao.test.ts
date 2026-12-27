import { tinhGioHoangDao } from '@/lib/calendar/auspicious/gioHoangDao'

describe('gioHoangDao', () => {
  it('returns 12 hours', () => {
    const result = tinhGioHoangDao(15, 6, 2026)
    expect(result).toHaveLength(12)
  })

  it('exactly 6 Hoàng Đạo and 6 Hắc Đạo', () => {
    const result = tinhGioHoangDao(15, 6, 2026)
    const hd = result.filter(r => r.loai === 'Hoàng Đạo')
    const hd2 = result.filter(r => r.loai === 'Hắc Đạo')
    expect(hd).toHaveLength(6)
    expect(hd2).toHaveLength(6)
  })

  it('all hours have names', () => {
    const result = tinhGioHoangDao(1, 1, 2026)
    result.forEach(r => expect(r.gio.length).toBeGreaterThan(0))
  })

  it('produces different results for different days', () => {
    const r1 = tinhGioHoangDao(1, 1, 2026)
    const r2 = tinhGioHoangDao(2, 1, 2026)
    const hd1 = r1.filter(r => r.loai === 'Hoàng Đạo').map(r => r.khung)
    const hd2 = r2.filter(r => r.loai === 'Hoàng Đạo').map(r => r.khung)
    expect(hd1).not.toEqual(hd2)
  })

  it('handles leap year dates', () => {
    const result = tinhGioHoangDao(29, 2, 2024)
    expect(result).toHaveLength(12)
  })

  it('all hours have valid sao names', () => {
    const result = tinhGioHoangDao(15, 6, 2026)
    result.forEach(r => {
      expect(r.sao.length).toBeGreaterThan(0)
    })
  })

  it('follows the branch of the day', () => {
    // 26/12/2026 is Giáp Tuất
    const lucky = tinhGioHoangDao(26, 12, 2026).filter(r => r.loai === 'Hoàng Đạo').map(r => r.khung)
    expect(lucky).toEqual(['Dần', 'Thìn', 'Tỵ', 'Thân', 'Dậu', 'Hợi'])
  })
})
