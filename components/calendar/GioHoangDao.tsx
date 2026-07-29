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
          <div className="bg-green-50 rounded-lg p-3 border border-green-200 dark:bg-green-900/20 dark:border-green-800">
            <h4 className="text-sm font-bold text-green-700 dark:text-green-400 mb-2">{t('auspiciousHours', { count: data.hoangDao?.length || 0 })}</h4>
            <div className="space-y-1">
              {data.hoangDao?.map((h: any, i: number) => (
                <div key={i} className="text-xs text-green-800 dark:text-green-300">
                  <span className="font-medium">{h.khung}:</span> {h.sao} — {h.gio}
                </div>
              ))}
            </div>
          </div>
          <div className="bg-red-50 rounded-lg p-3 border border-red-200 dark:bg-red-900/20 dark:border-red-800">
            <h4 className="text-sm font-bold text-red-700 dark:text-red-400 mb-2">{t('inauspiciousHours', { count: data.hacDao?.length || 0 })}</h4>
            <div className="space-y-1">
              {data.hacDao?.map((h: any, i: number) => (
                <div key={i} className="text-xs text-red-800 dark:text-red-300">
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
