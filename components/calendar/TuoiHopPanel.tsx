'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

const CHI_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

export default function TuoiHopPanel() {
  const t = useTranslations('calendarTools')
  const [chi1, setChi1] = useState(1)
  const [chi2, setChi2] = useState(7)
  const [result, setResult] = useState<any>(null)

  const traCuu = async () => {
    const r = await customFetch(`/api/v1/calendar/tuoi-hop?chi1=${chi1}&chi2=${chi2}`).then(r => r.json())
    setResult(r)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-4 items-end">
        <div>
          <label className="text-xs font-medium block">{t('firstZodiac')}</label>
          <select value={chi1} onChange={e => setChi1(Number(e.target.value))} className="border rounded px-2 py-1 text-sm dark:border-stone-600 dark:bg-stone-800">
            {CHI_OPTIONS.map(chi => <option key={chi} value={chi}>{t(`zodiac.${chi}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium block">{t('secondZodiac')}</label>
          <select value={chi2} onChange={e => setChi2(Number(e.target.value))} className="border rounded px-2 py-1 text-sm dark:border-stone-600 dark:bg-stone-800">
            {CHI_OPTIONS.map(chi => <option key={chi} value={chi}>{t(`zodiac.${chi}`)}</option>)}
          </select>
        </div>
        <button onClick={traCuu} className="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-sm">{t('lookup')}</button>
      </div>
      {result && (
        <div className="bg-stone-50 rounded-lg p-3 text-sm space-y-1 dark:bg-stone-800">
          {result.quanHe?.map((r: any, i: number) => (
            <p key={i}><strong>{r.loai}:</strong> {r.moTa}</p>
          ))}
        </div>
      )}
    </div>
  )
}
