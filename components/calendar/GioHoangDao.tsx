'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function GioHoangDao({ date: initialDate }: { date?: string }) {
  const t = useTranslations('calendarTools')
  const [date, setDate] = useState(initialDate || new Date().toISOString().split('T')[0])
  const [data, setData] = useState<{ hoangDao: any[]; hacDao: any[] } | null>(null)

  useEffect(() => {
    customFetch(`/api/v1/calendar/hoang-dao?date=${date}`)
      .then(r => r.json())
      .then(d => setData(d))
      .catch(() => setData(null))
  }, [date])

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium">{t('dateLabel')}</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="border rounded px-2 py-1 text-sm dark:border-stone-600 dark:bg-stone-800"
        />
      </div>
      {data && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-emerald-50 rounded-lg p-3 border border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800">
            <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mb-2">{t('auspiciousHours', { count: data.hoangDao?.length || 0 })}</h4>
            <div className="space-y-1">
              {data.hoangDao?.map((h: any, i: number) => (
                <div key={i} className="text-xs text-emerald-800 dark:text-emerald-300">
                  <span className="font-medium">{h.khung}:</span> {h.sao} — {h.gio}
                </div>
              ))}
            </div>
          </div>
          <div className="bg-rose-50 rounded-lg p-3 border border-rose-200 dark:bg-rose-900/20 dark:border-rose-800">
            <h4 className="text-sm font-bold text-rose-700 dark:text-rose-400 mb-2">{t('inauspiciousHours', { count: data.hacDao?.length || 0 })}</h4>
            <div className="space-y-1">
              {data.hacDao?.map((h: any, i: number) => (
                <div key={i} className="text-xs text-rose-800 dark:text-rose-300">
                  <span className="font-medium">{h.khung}:</span> {h.sao} — {h.gio}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
