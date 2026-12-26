'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { Solar, Lunar } from 'lunar-javascript'
import { customFetch } from '@/utils/api/fetch'

interface HoangDaoHour {
  gio: string
  khung: string
  sao: string
}

interface HoangDaoResponse {
  hoangDao: HoangDaoHour[]
  hacDao: HoangDaoHour[]
}

interface DayCell {
  solarDay: number
  lunarDay: number
  lunarMonth: number
  isLunarFirst: boolean
}

const WEEKDAY_KEYS = [
  'weekdayMonday',
  'weekdayTuesday',
  'weekdayWednesday',
  'weekdayThursday',
  'weekdayFriday',
  'weekdaySaturday',
  'weekdaySunday',
] as const

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getDayCell(year: number, month: number, day: number): DayCell {
  const lunar: Lunar = Solar.fromYmd(year, month, day).getLunar()
  return {
    solarDay: day,
    lunarDay: lunar.getDay(),
    lunarMonth: lunar.getMonth(),
    isLunarFirst: lunar.getDay() === 1,
  }
}

export default function MonthlyLunarCalendar() {
  const t = useTranslations('calendarTools')
  const tLanding = useTranslations('landing')
  const tCommon = useTranslations('common')
  const locale = useLocale()

  const today = useMemo(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
  }, [])

  const [view, setView] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [hours, setHours] = useState<HoangDaoResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  const goToMonth = useCallback((delta: number) => {
    setView((current) => {
      const month = current.month + delta
      if (month < 1) return { year: current.year - 1, month: 12 }
      if (month > 12) return { year: current.year + 1, month: 1 }
      return { year: current.year, month }
    })
  }, [])

  const cells = useMemo(() => {
    const { year, month } = view
    const offset = (Solar.fromYmd(year, month, 1).getWeek() + 6) % 7
    const daysInMonth = new Date(year, month, 0).getDate()
    const result: Array<DayCell | null> = []
    for (let i = 0; i < offset; i += 1) result.push(null)
    for (let day = 1; day <= daysInMonth; day += 1) result.push(getDayCell(year, month, day))
    while (result.length % 7 !== 0) result.push(null)
    return result
  }, [view])

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
        new Date(view.year, view.month - 1, 1),
      ),
    [locale, view],
  )

  const handleDayClick = useCallback((year: number, month: number, day: number) => {
    setSelectedDate(formatDate(year, month, day))
  }, [])

  useEffect(() => {
    if (!selectedDate) {
      // Defer the reset so React doesn't flag a synchronous setState inside
      // the effect body (cascading render warning).
      queueMicrotask(() => {
        setHours(null)
        setLoadFailed(false)
      })
      return
    }
    let cancelled = false
    queueMicrotask(() => {
      setLoading(true)
      setLoadFailed(false)
    })
    customFetch(`/api/v1/calendar/hoang-dao?date=${selectedDate}`)
      .then((response) => response.json())
      .then((data: HoangDaoResponse) => {
        if (!cancelled) setHours(data)
      })
      .catch(() => {
        if (!cancelled) {
          setHours(null)
          setLoadFailed(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedDate])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goToMonth(-1)}
          aria-label={t('prevMonth')}
          title={t('prevMonth')}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:border-teal-400 hover:bg-teal-50 hover:text-teal-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-teal-500 dark:hover:bg-teal-900/20 dark:hover:text-teal-400"
        >
          <CaretLeft weight="duotone" className="size-4" />
        </button>
        <h3 className="truncate text-center font-serif text-base font-bold capitalize text-stone-800 dark:text-stone-100">
          {monthTitle}
        </h3>
        <button
          type="button"
          onClick={() => goToMonth(1)}
          aria-label={t('nextMonth')}
          title={t('nextMonth')}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:border-teal-400 hover:bg-teal-50 hover:text-teal-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-teal-500 dark:hover:bg-teal-900/20 dark:hover:text-teal-400"
        >
          <CaretRight weight="duotone" className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {WEEKDAY_KEYS.map((key) => (
          <div
            key={key}
            className="rounded-lg bg-stone-100 py-1.5 text-center text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:bg-stone-900/70 dark:text-stone-400 sm:text-xs"
          >
            {tLanding(key)}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {cells.map((cell, index) => {
          if (!cell) {
            return <div key={`empty-${index}`} aria-hidden="true" />
          }
          const dateStr = formatDate(view.year, view.month, cell.solarDay)
          const isToday =
            view.year === today.year && view.month === today.month && cell.solarDay === today.day
          const isSelected = selectedDate === dateStr
          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => handleDayClick(view.year, view.month, cell.solarDay)}
              className={`relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors sm:h-14 ${
                isToday
                  ? 'border-amber-400 ring-2 ring-amber-400/60 dark:border-amber-500 dark:ring-amber-500/40'
                  : 'border-stone-200 dark:border-stone-700'
              } ${
                isSelected
                  ? 'bg-teal-50 dark:bg-teal-900/30'
                  : 'bg-white hover:bg-teal-50/70 dark:bg-stone-800 dark:hover:bg-teal-900/20'
              }`}
            >
              {cell.isLunarFirst && (
                <span className="absolute right-1 top-1 rounded bg-amber-100 px-1 text-[9px] font-bold leading-tight text-amber-700 dark:bg-amber-900/70 dark:text-amber-300">
                  {Math.abs(cell.lunarMonth)}/1
                </span>
              )}
              <span
                className={`text-sm font-bold leading-none sm:text-base ${
                  isToday ? 'text-amber-600 dark:text-amber-400' : 'text-stone-800 dark:text-stone-100'
                }`}
              >
                {cell.solarDay}
              </span>
              <span className="text-[10px] leading-none text-stone-500 dark:text-stone-400">
                {cell.lunarDay}
              </span>
            </button>
          )
        })}
      </div>

      {selectedDate && (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-700 dark:bg-stone-900/40">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100">
              {t('hoangDaoHours')}
            </h4>
            <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
              {selectedDate}
            </span>
          </div>
          {loading && (
            <p className="text-xs text-stone-500 dark:text-stone-400">{tCommon('loading')}</p>
          )}
          {!loading && loadFailed && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{tCommon('error')}</p>
          )}
          {!loading && !loadFailed && hours && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-900/20">
                <h5 className="mb-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {t('auspiciousHours', { count: hours.hoangDao.length })}
                </h5>
                <ul className="space-y-1">
                  {hours.hoangDao.map((hour, index) => (
                    <li key={index} className="text-xs text-emerald-800 dark:text-emerald-300">
                      <span className="font-medium">{hour.khung}:</span> {hour.sao} — {hour.gio}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-900/20 dark:border-rose-800 dark:bg-rose-900/30">
                <h5 className="mb-2 text-xs font-bold text-rose-700 dark:text-rose-400">
                  {t('inauspiciousHours', { count: hours.hacDao.length })}
                </h5>
                <ul className="space-y-1">
                  {hours.hacDao.map((hour, index) => (
                    <li key={index} className="text-xs text-rose-800 dark:text-rose-300">
                      <span className="font-medium">{hour.khung}:</span> {hour.sao} — {hour.gio}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
