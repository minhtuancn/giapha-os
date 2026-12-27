'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function NguHanhPanel() {
  const t = useTranslations('calendarTools')
  const [nam1, setNam1] = useState(1990)
  const [nam2, setNam2] = useState(1995)
  const [result, setResult] = useState<any>(null)

  const traCuu = async () => {
    const r = await customFetch(`/api/v1/calendar/ngu-hanh?nam1=${nam1}&nam2=${nam2}`).then(r => r.json())
    setResult(r)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-4 items-end">
        <div>
          <label className="text-xs font-medium block">{t('firstBirthYear')}</label>
          <input type="number" value={nam1} onChange={e => setNam1(Number(e.target.value))} className="border rounded px-2 py-1 text-sm w-24 dark:border-stone-600 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-medium block">{t('secondBirthYear')}</label>
          <input type="number" value={nam2} onChange={e => setNam2(Number(e.target.value))} className="border rounded px-2 py-1 text-sm w-24 dark:border-stone-600 dark:bg-stone-800" />
        </div>
        <button onClick={traCuu} className="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-sm">{t('lookup')}</button>
      </div>
      {result && (
        <div className="bg-stone-50 rounded-lg p-3 text-sm space-y-2 dark:bg-stone-800">
          <p><strong>{t('firstElement')}</strong> {result.nam1?.nam} — {result.nam1?.tenMenh} ({result.nam1?.menh})</p>
          <p><strong>{t('secondElement')}</strong> {result.nam2?.nam} — {result.nam2?.tenMenh} ({result.nam2?.menh})</p>
          <p className={`font-bold ${result.ketQua === 'Tương sinh' ? 'text-emerald-700 dark:text-emerald-400' : result.ketQua === 'Tương khắc' ? 'text-rose-700 dark:text-rose-400' : 'text-stone-700 dark:text-stone-300'}`}>
            {result.ketQua}: {result.moTa}
          </p>
          <div className="text-xs text-stone-500 dark:text-stone-400">
            <p><strong>{t('compatibleColors', { year: result.nam1?.nam })}</strong> {result.nam1?.colors?.join(', ')}</p>
            <p><strong>{t('compatibleDirections')}</strong> {result.nam1?.directions?.join(', ')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
