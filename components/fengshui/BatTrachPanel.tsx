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
        <button onClick={traCuu} className="px-4 py-1.5 bg-amber-700 text-white rounded-lg text-sm hover:bg-amber-800">{t('lookup')}</button>
      </div>

      {result && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-200 dark:border-amber-700 p-4">
            <p className="text-lg font-bold text-amber-900">{t('lifeGua', { name: result.cungPhi?.ten, group: result.cungPhi?.nhom })}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-green-50 rounded-xl border border-green-200 p-4">
              <h4 className="font-bold text-green-700 mb-3">{t('favorableDirections')}</h4>
              <div className="space-y-2">
                {result.huongTot?.map((h: any, i: number) => (
                  <div key={i} className="flex items-center justify-between bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
                    <div>
                      <span className="font-medium text-sm">{h.huong}</span>
                      <span className="text-xs text-gray-500 dark:text-stone-400 ml-2">({h.degree}°)</span>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-green-600">{h.sao}</div>
                      <div className="text-[10px] text-green-500">{h.diem}/8</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-red-50 rounded-xl border border-red-200 p-4">
              <h4 className="font-bold text-red-700 mb-3">{t('unfavorableDirections')}</h4>
              <div className="space-y-2">
                {result.huongXau?.map((h: any, i: number) => (
                  <div key={i} className="flex items-center justify-between bg-white dark:bg-stone-800 rounded-lg p-2 shadow-sm">
                    <div>
                      <span className="font-medium text-sm">{h.huong}</span>
                      <span className="text-xs text-gray-500 dark:text-stone-400 ml-2">({h.degree}°)</span>
                    </div>
                    <div className="text-xs font-bold text-red-600">{h.sao}</div>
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
