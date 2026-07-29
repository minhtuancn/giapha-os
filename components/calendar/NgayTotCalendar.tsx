'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function NgayTotCalendar() {
  const t = useTranslations('calendarTools')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [data, setData] = useState<{ truc: string; danhGia: Record<string, { diem: number; nhanXet: string }> } | null>(null)

  useEffect(() => {
    customFetch(`/api/v1/calendar/ngay-tot?date=${date}`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(null))
  }, [date])

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium">{t('dateLabel')}</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border rounded px-2 py-1 text-sm dark:border-stone-600 dark:bg-stone-800" />
      </div>
      {data && (
        <div>
          <p className="text-sm mb-2"><strong>{t('dutyLabel')}</strong> {data.truc}</p>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(data.danhGia || {}).map(([event, dg]: [string, any]) => (
              <div key={event} className={`rounded-lg border p-2 text-xs ${dg.diem === 5 ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-gray-50 border-gray-200 dark:bg-stone-800 dark:border-stone-700'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-medium">{event}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${dg.diem === 5 ? 'bg-green-200 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-gray-200 text-gray-600 dark:bg-stone-700 dark:text-stone-400'}`}>
                    {dg.diem}/5
                  </span>
                </div>
                <p className="text-[10px] text-gray-600 dark:text-stone-400 mt-1">{dg.nhanXet}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
