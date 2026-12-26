'use client'

import { useState } from 'react'
import { timSon24 } from '@/lib/fengshui/laBan'
import { useTranslations } from 'next-intl'

export default function HuongMoInfo({ initialDegree }: { initialDegree?: number }) {
  const t = useTranslations('fengShui')
  const [degree, setDegree] = useState(initialDegree || 0)

  const son = timSon24(degree)

  return (
    <div className="bg-gradient-to-r from-stone-50 to-amber-50 dark:from-stone-800 dark:to-amber-900/30 rounded-xl border border-stone-200 dark:border-stone-700 p-4 space-y-3">
      <h3 className="font-bold text-stone-800 dark:text-stone-100">{t('graveDirectionTitle')}</h3>
      <div className="flex items-center gap-4">
        <label className="text-sm font-medium">{t('bearingLabel')}</label>
        <input
          type="range" min={0} max={360} value={degree}
          onChange={e => setDegree(Number(e.target.value))}
          className="w-40"
        />
        <input
          type="number" value={degree}
          onChange={e => setDegree(Number(e.target.value) % 360)}
          className="border rounded px-2 py-1 text-sm w-20 text-center"
        />
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-stone-500 dark:text-stone-400">{t('direction')}</div>
          <div className="font-bold text-stone-800 dark:text-stone-100">{son.huongChinh || '—'}</div>
        </div>
        <div className="bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-stone-500 dark:text-stone-400">{t('twentyFourMountains')}</div>
          <div className="font-bold text-stone-800 dark:text-stone-100">{son.son || '—'}</div>
        </div>
        <div className="bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
          <div className="text-[10px] text-stone-500 dark:text-stone-400">{t('bagua')}</div>
          <div className="font-bold text-stone-800 dark:text-stone-100">{son.batQuai || '—'}</div>
        </div>
      </div>
    </div>
  )
}
