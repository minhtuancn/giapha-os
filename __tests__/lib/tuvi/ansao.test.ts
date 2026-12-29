import { lapLaSo } from '@/lib/tuvi/ansao'

describe('ansao', () => {
  it('computes chart for Nam, 15/6/1990, giờ Dần (4h)', () => {
    const chart = lapLaSo({
      hoTen: 'Nguyễn Văn A',
      ngay: 15, thang: 6, nam: 1990,
      gio: 4, gioiTinh: 1, duongLich: true,
    })
    expect(chart.info.hoTen).toBe('Nguyễn Văn A')
    expect(chart.info.cucSo).toBeGreaterThanOrEqual(2)
    expect(chart.info.cucSo).toBeLessThanOrEqual(6)
    expect(chart.palaces).toHaveLength(12)
    const names = chart.palaces.map(p => p.ten)
    expect(names).toContain('Mệnh')
    expect(names).toContain('Tài Bạch')
  })

  it('handles different genders producing different charts', () => {
    const nam = lapLaSo({ hoTen: 'A', ngay: 1, thang: 1, nam: 2000, gio: 1, gioiTinh: 1 })
    const nu = lapLaSo({ hoTen: 'B', ngay: 1, thang: 1, nam: 2000, gio: 1, gioiTinh: -1 })
    // The decades run the other way round.
    expect(nam.palaces.map((p) => p.daiHan)).not.toEqual(nu.palaces.map((p) => p.daiHan))
  })

  it('all 12 palaces have a chi assigned', () => {
    const chart = lapLaSo({ hoTen: 'A', ngay: 15, thang: 6, nam: 1990, gio: 4, gioiTinh: 1 })
    const chis = chart.palaces.map(p => p.chi)
    expect(chis.every(c => c.length > 0)).toBe(true)
  })

  it('places both chính tinh and phụ tinh', () => {
    const chart = lapLaSo({ hoTen: 'A', ngay: 15, thang: 6, nam: 1990, gio: 4, gioiTinh: 1 })
    const allStars = chart.palaces.flatMap(p => p.sao)
    expect(allStars.length).toBeGreaterThan(14) // At least 14 chính tinh + more
    const ids = allStars.map(s => s.id)
    expect(ids).toContain(1) // Tử Vi
    expect(ids).toContain(7) // Thiên Phủ
  })

  it('includes Tứ Hóa stars', () => {
    const chart = lapLaSo({ hoTen: 'A', ngay: 15, thang: 6, nam: 1990, gio: 4, gioiTinh: 1 })
    const allNames = chart.palaces.flatMap(p => p.sao.map(s => s.ten))
    expect(allNames).toContain('Hóa Lộc')
    expect(allNames).toContain('Hóa Kỵ')
  })

  it('Tuan and Triet are marked in some palaces', () => {
    const chart = lapLaSo({ hoTen: 'A', ngay: 15, thang: 6, nam: 1990, gio: 4, gioiTinh: 1 })
    const hasTuan = chart.palaces.some(p => p.coTuan)
    const hasTriet = chart.palaces.some(p => p.coTriet)
    expect(hasTuan || hasTriet).toBe(true)
  })

  it('handles lunar date input', () => {
    const chart = lapLaSo({
      hoTen: 'C', ngay: 15, thang: 1, nam: 2000,
      gio: 4, gioiTinh: 1, duongLich: false,
    })
    expect(chart.palaces).toHaveLength(12)
  })

  it('includes Đại hạn ranges in each palace', () => {
    const chart = lapLaSo({ hoTen: 'A', ngay: 15, thang: 6, nam: 1990, gio: 4, gioiTinh: 1 })
    chart.palaces.forEach(p => {
      expect(p.daiHan).toBeTruthy()
    })
  })
})
