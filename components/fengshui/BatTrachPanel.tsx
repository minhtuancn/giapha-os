'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function BatTrachPanel() {
  const t = useTranslations('fengShui')
  const [namSinh, setNamSinh] = useState(1990)
  const [gioiTinh, setGioiTinh] = useState<'nam' | 'nữ'>('nam')
  const [result, setResult] = useState<any>(null)

  const traCuu = async () => {
    const res = await customFetch(`/api/v1/fengshui/bat-trach?namSinh=${namSinh}&gioiTinh=${gioiTinh}`)
    const data = await res.json()
    setResult(data)
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4 items-end">
        <div>
          <label className="text-xs font-medium block mb-1">{t('birthYear')}</label>
          <input type="number" value={namSinh} onChange={e => setNamSinh(Number(e.target.value))} className="border rounded px-2 py-1 text-sm w-24" />
        </div>
        <div>
          <label className="text-xs font-medium block mb-1">{t('gender')}</label>
          <select value={gioiTinh} onChange={e => setGioiTinh(e.target.value as any)} className="border rounded px-2 py-1 text-sm">
            <option value="nam">{t('male')}</option>
            <option value="nữ">{t('female')}</option>
          </select>
        </div>
        <button onClick={traCuu} className="px-4 py-1.5 bg-teal-600 text-white rounded-lg text-sm hover:bg-teal-700">{t('lookup')}</button>
      </div>

      {result && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-200 dark:border-amber-700 p-4 dark:from-amber-950/40 dark:to-orange-950/40">
            <p className="text-lg font-bold text-amber-900 dark:text-amber-300">{t('lifeGua', { name: result.cungPhi?.ten, group: result.cungPhi?.nhom })}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4 dark:bg-emerald-900/30 dark:border-emerald-800">
              <h4 className="font-bold text-emerald-700 mb-3 dark:text-emerald-300">{t('favorableDirections')}</h4>
              <div className="space-y-2">
                {result.huongTot?.map((h: any, i: number) => (
                  <div key={i} className="flex items-center justify-between bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
                    <div>
                      <span className="font-medium text-sm">{h.huong}</span>
                      <span className="text-xs text-stone-500 dark:text-stone-400 ml-2">({h.degree}°)</span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{h.sao}</div>
                      <div className="text-[10px] text-emerald-500">{h.diem}/8</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-rose-50 rounded-xl border border-rose-200 p-4 dark:bg-rose-900/30 dark:border-rose-800">
              <h4 className="font-bold text-rose-700 mb-3 dark:text-rose-300">{t('unfavorableDirections')}</h4>
              <div className="space-y-2">
                {result.huongXau?.map((h: any, i: number) => (
                  <div key={i} className="flex items-center justify-between bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
                    <div>
                      <span className="font-medium text-sm">{h.huong}</span>
                      <span className="text-xs text-stone-500 dark:text-stone-400 ml-2">({h.degree}°)</span>
                    </div>
                    <div className="text-xs font-bold text-rose-600 dark:text-rose-400">{h.sao}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
