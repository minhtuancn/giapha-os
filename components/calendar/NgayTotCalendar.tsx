'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch"
import { CalendarCheck, ClockClockwise, CaretDown, Info } from '@phosphor-icons/react'

export default function NgayTotCalendar() {
  const t = useTranslations('calendarTools')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [data, setData] = useState<{ truc: string; danhGia: Record<string, { diem: number; nhanXet: string }> } | null>(null)
  const [hours, setHours] = useState<{ hoangDao: any[]; hacDao: any[] } | null>(null)
  const [showExplain, setShowExplain] = useState(false)

  useEffect(() => {
    customFetch(`/api/v1/calendar/ngay-tot?date=${date}`)
      .then(r => r.json())
      .then(setData)
      .catch(() => setData(null))
    customFetch(`/api/v1/calendar/hoang-dao?date=${date}`)
      .then(r => r.json())
      .then(setHours)
      .catch(() => setHours(null))
  }, [date])

  const isToday = date === new Date().toISOString().split('T')[0]
  const goodCount = data ? Object.values(data.danhGia || {}).filter(dg => dg.diem >= 4).length : 0
  const totalCount = data ? Object.values(data.danhGia || {}).length : 0
  const overall = data
    ? (goodCount / Math.max(totalCount, 1)) >= 0.6 ? 'good' : (goodCount / Math.max(totalCount, 1)) >= 0.4 ? 'neutral' : 'bad'
    : 'neutral'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm font-medium">{t('dateLabel')}</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border rounded-lg px-2.5 py-1.5 text-sm dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100" />
        {isToday && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <CalendarCheck weight="duotone" className="size-3.5" /> Hôm nay
          </span>
        )}
      </div>

      {data && (
        <div className="space-y-3">
          {/* Overall summary */}
          <div className={`flex flex-wrap items-center gap-2 p-3 rounded-xl border ${overall === 'good' ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800' : overall === 'bad' ? 'bg-rose-50 border-rose-200 dark:bg-rose-900/20 dark:border-rose-800' : 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800'}`}>
            <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${overall === 'good' ? 'text-emerald-700 dark:text-emerald-300' : overall === 'bad' ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>
              {overall === 'good' ? '✓ Ngày tốt' : overall === 'bad' ? '✗ Ngày xấu' : '◐ Ngày bình thường'}
            </span>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              {goodCount}/{totalCount} việc được đánh giá tốt
            </span>
          </div>

          {/* Trực + detail grid */}
          <div>
            <p className="text-sm mb-2 flex items-center gap-1.5"><Info weight="duotone" className="size-4 text-teal-600" /><strong>{t('dutyLabel')}</strong> {data.truc}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.entries(data.danhGia || {}).map(([event, dg]: [string, any]) => (
                <div key={event} className={`rounded-lg border p-2.5 text-xs ${dg.diem === 5 ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : dg.diem >= 4 ? 'bg-emerald-50/60 border-emerald-200/70 dark:bg-emerald-900/10 dark:border-emerald-800/60' : 'bg-gray-50 border-gray-200 dark:bg-stone-800 dark:border-stone-700'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-stone-700 dark:text-stone-200">{event}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${dg.diem >= 4 ? 'bg-green-200 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-gray-200 text-gray-600 dark:bg-stone-700 dark:text-stone-400'}`}>
                      {dg.diem}/5
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-600 dark:text-stone-400 mt-1 leading-relaxed">{dg.nhanXet}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Giờ hoàng đạo */}
          {hours && hours.hoangDao && hours.hoangDao.length > 0 && (
            <div className="p-3 rounded-xl border border-teal-100 dark:border-teal-800/50 bg-teal-50/60 dark:bg-teal-900/10">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-300 flex items-center gap-1.5 mb-2">
                <ClockClockwise weight="duotone" className="size-4" /> {t('hoangDaoHours')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {hours.hoangDao.map((h: any, i: number) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-stone-700 border border-teal-200 dark:border-teal-800 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    {h.gio ?? h.hour ?? h.name ?? `Giờ ${i + 1}`}
                    {h.note ? <span className="font-normal text-stone-400">· {h.note}</span> : null}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Giải nghĩa toggle */}
          <button
            type="button"
            onClick={() => setShowExplain(s => !s)}
            className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 dark:text-stone-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
          >
            <CaretDown className={`size-3.5 transition-transform ${showExplain ? 'rotate-180' : ''}`} />
            {showExplain ? 'Ẩn giải nghĩa' : 'Giải nghĩa thêm'}
          </button>
          {showExplain && (
            <div className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed p-3 rounded-lg bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-700">
              <p className="mb-1.5"><strong>Trực:</strong> {data.truc} — ngày thuộc trực (sao trực) này ảnh hưởng đến mức độ tốt xấu của các việc khởi sự.</p>
              <p className="mb-1.5"><strong>Điểm 5/5:</strong> việc rất tốt trong ngày, nên ưu tiên thực hiện. Điểm thấp hơn: nên cân nhắc, tránh khởi sự việc lớn.</p>
              <p><strong>Giờ hoàng đạo:</strong> 6 giờ tốt nhất trong ngày để xuất hành, khai trương, cưới hỏi, động thổ. Tránh các giờ hắc đạo còn lại.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
