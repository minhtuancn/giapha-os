import { solarToLunar, lunarToSolar } from '@/lib/calendar/lunar'

export interface LunarDate {
  day: number
  month: number
  year: number
  isLeap: boolean
}

export function solar2lunar(dd: number, mm: number, yyyy: number, _timeZone = 7): LunarDate {
  const result = solarToLunar({ day: dd, month: mm, year: yyyy })
  return {
    day: result.day,
    month: result.month,
    year: result.year,
    isLeap: result.isLeapMonth,
  }
}

export function lunar2solar(dd: number, mm: number, yyyy: number, isLeap = false, _timeZone = 7): { day: number; month: number; year: number } {
  const result = lunarToSolar({ day: dd, month: mm, year: yyyy, isLeapMonth: isLeap })
  return { day: result.day, month: result.month, year: result.year }
}

/**
 * Compute Julian Day Number for a given date. Needed for Can Chi ngày calculation.
 * Formula from Jean Meeus' Astronomical Algorithms.
 */
export function jdFromDate(dd: number, mm: number, yyyy: number): number {
  const a = Math.floor((14 - mm) / 12)
  const y = yyyy + 4800 - a
  const m = mm + 12 * a - 3
  let jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083
  }
  return jd
}
