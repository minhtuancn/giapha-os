import { solar2lunar, jdFromDate } from '@/lib/tuvi/calendar'

describe('calendar', () => {
  it('converts solar to lunar', () => {
    const lunar = solar2lunar(15, 6, 1990)
    expect(lunar.day).toBeGreaterThan(0)
    expect(lunar.month).toBeGreaterThan(0)
    expect(lunar.year).toBe(1990)
    expect(typeof lunar.isLeap).toBe('boolean')
  })

  it('calculates JD for known date (Jan 1, 2000)', () => {
    expect(jdFromDate(1, 1, 2000)).toBe(2451545)
  })

  it('calculates JD for common date', () => {
    expect(jdFromDate(15, 6, 1990)).toBe(2448058)
  })
})
