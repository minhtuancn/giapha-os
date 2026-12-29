import { lapLaSo } from '@/lib/tuvi'
import { hopTuoi, lunarBirthYear, xemNamXayDung, xemTuoi } from '@/lib/tuvi/tuoi'

const chart = (values: Partial<Parameters<typeof lapLaSo>[0]> = {}) =>
  lapLaSo({ hoTen: '', ngay: 26, thang: 4, nam: 1946, gio: 14, gioiTinh: 1, ...values })

describe('a chart', () => {
  it('has twelve palaces, each at its own place, and fourteen main stars', () => {
    const { palaces } = chart()
    expect(new Set(palaces.map(({ viTri }) => viTri)).size).toBe(12)
    const main = palaces.flatMap(({ sao }) => sao).filter(({ id }) => id <= 14)
    expect(main).toHaveLength(14)
    expect(main.every(({ trangThai }) => 'MVĐBH'.includes(trangThai) && trangThai)).toBe(true)
  })

  it('counts decades from the number of the bureau', () => {
    for (let gio = 0; gio < 24; gio += 2) {
      const ranges = chart({ gio }).palaces.map(({ daiHan }) => daiHan.split('-').map(Number)).sort((a, b) => a[0] - b[0])
      expect([2, 3, 4, 5, 6]).toContain(ranges[0][0])
      ranges.forEach(([from, to], index) => expect([from, to]).toEqual([ranges[0][0] + index * 10, ranges[0][0] + index * 10 + 9]))
    }
  })

  it('draws the same chart from the solar and the lunar date', () => {
    // 10 February 2024 was the first day of Giáp Thìn.
    const solar = chart({ ngay: 10, thang: 2, nam: 2024 })
    expect(solar.info.ngaySinhAm).toContain('1/1/')
    expect(chart({ ngay: 1, thang: 1, nam: 2024, duongLich: false })).toEqual(solar)
  })

  it('counts from 23 hours as the next day, but shows the date of birth', () => {
    const late = chart({ ngay: 31, thang: 12, nam: 1999, gio: 23 })
    expect(late.info.ngaySinhDuong).toBe('31/12/1999')
    expect(late.palaces).toEqual(chart({ ngay: 1, thang: 1, nam: 2000, gio: 0 }).palaces)
  })
})

describe('what a year tells', () => {
  it.each([
    [1984, 'Giáp Tý', 'Chuột', 'Hải Trung Kim', 'Kim'],
    [1990, 'Canh Ngọ', 'Ngựa', 'Lộ Bàng Thổ', 'Thổ'],
    [1963, 'Quý Mão', 'Mèo', 'Kim Bạch Kim', 'Kim'],
    [2024, 'Giáp Thìn', 'Rồng', 'Phú Đăng Hỏa', 'Hỏa'],
  ])('%i is %s', (nam, canChi, conGiap, napAm, hanh) => {
    expect(xemTuoi(nam, 1)).toMatchObject({ canChi, conGiap, napAm, hanh })
  })

  it('names the element of the sound the same way in all sixty years', () => {
    for (let nam = 1924; nam < 1984; nam++) {
      const { napAm, hanh } = xemTuoi(nam, 1)
      expect(napAm.endsWith(hanh)).toBe(true)
    }
  })

  it('takes those born before Tết to the year before', () => {
    const birth = { gender: 'male', birthYear: 1990, birthMonth: 1, birthDay: 20, lunarYear: null }
    expect(lunarBirthYear(birth)).toBe(1989)
    expect(lunarBirthYear({ ...birth, birthMonth: 6 })).toBe(1990)
    expect(lunarBirthYear({ ...birth, birthDay: null })).toBe(1990)
    expect(lunarBirthYear({ ...birth, lunarYear: 1988 })).toBe(1988)
  })
})

describe('matching ages', () => {
  const rates = (a: number, b: number) => Object.fromEntries(hopTuoi({ nam: a, gioiTinh: 1 }, { nam: b, gioiTinh: -1 }).criteria.map(({ key, rate }) => [key, rate]))
  it.each([
    [1984, 1990, 'bad'], // Tý - Ngọ
    [1984, 1988, 'good'], // Tý - Thìn
    [1984, 1985, 'good'], // Tý - Sửu
    [1984, 1991, 'bad'], // Tý - Mùi
    [1984, 1987, 'neutral'], // Tý - Mão
    [1986, 1995, 'good'], // Dần - Hợi
    [1986, 1989, 'bad'], // Dần - Tỵ
    [1987, 1988, 'bad'], // Mão - Thìn
  ])('branches of %i and %i: %s', (a, b, rate) => expect(rates(a, b).branch).toBe(rate))

  it('is the same whoever is named first, and never above eight', () => {
    for (let b = 1950; b < 2010; b++) {
      const [one, two] = [hopTuoi({ nam: 1984, gioiTinh: 1 }, { nam: b, gioiTinh: -1 }), hopTuoi({ nam: b, gioiTinh: -1 }, { nam: 1984, gioiTinh: 1 })]
      expect(one.points).toBe(two.points)
      expect(one.points).toBeLessThanOrEqual(8)
    }
  })
})

describe('years for building', () => {
  it('counts ages as elders do and finds Kim Lâu', () => {
    expect(xemNamXayDung(1990, 2026)).toMatchObject({ tuoi: 37, kimLau: 'Kim Lâu Thân', tot: false })
    expect(xemNamXayDung(1990, 2025).kimLau).toBeNull()
  })
  it.each([[10, 'Nhất Cát'], [20, 'Nhì Nghi'], [30, 'Tam Địa Sát'], [40, 'Tứ Tấn Tài'], [50, 'Ngũ Thọ Tử'], [60, 'Lục Hoang Ốc'], [31, 'Tứ Tấn Tài'], [70, 'Nhất Cát']])(
    'at %i it is %s',
    (tuoi, ten) => expect(xemNamXayDung(1950, 1950 + tuoi - 1).hoangOc.ten).toBe(ten),
  )
  it('finds the three years of Tam Tai', () => {
    // Born in a year of Ngọ: Thân, Dậu, Tuất, which are 2028 to 2030.
    expect(Array.from({ length: 6 }, (_, step) => 2026 + step).filter((nam) => xemNamXayDung(1990, nam).tamTai)).toEqual([2028, 2029, 2030])
    // Born in a year of Tỵ: Hợi, Tý, Sửu.
    expect(Array.from({ length: 6 }, (_, step) => 2030 + step).filter((nam) => xemNamXayDung(1989, nam).tamTai)).toEqual([2031, 2032, 2033])
  })
})
