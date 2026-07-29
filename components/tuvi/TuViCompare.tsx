'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function TuViCompare() {
  const t = useTranslations('tuVi')
  const [id1, setId1] = useState('')
  const [id2, setId2] = useState('')
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(false)

  const compare = async () => {
    if (!id1 || !id2) return
    setLoading(true)
    try {
      const res = await customFetch('/api/v1/tuvi/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId1: id1, memberId2: id2 }),
      })
      const data = await res.json()
      setResult(data)
    } catch { setResult(null) }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <input
          placeholder={t('firstMemberId')}
          value={id1}
          onChange={e => setId1(e.target.value)}
          className="border p-2 rounded flex-1 text-sm dark:border-stone-600 dark:bg-stone-800"
        />
        <input
          placeholder={t('secondMemberId')}
          value={id2}
          onChange={e => setId2(e.target.value)}
          className="border p-2 rounded flex-1 text-sm dark:border-stone-600 dark:bg-stone-800"
        />
        <button onClick={compare} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">
          {loading ? t('comparing') : t('compare')}
        </button>
      </div>
      {result && (
        <div className="bg-gray-50 rounded-lg p-4 text-sm space-y-2 dark:bg-stone-800">
          <p><strong>{t('element')}</strong> {(result as any).compatibility?.menh}</p>
          <p><strong>{t('heavenlyStemsEarthlyBranches')}</strong> {(result as any).compatibility?.canChi}</p>
          <p><strong>{t('spouse')}</strong> {(result as any).compatibility?.phuThe}</p>
          <p><strong>{t('overview')}</strong> {(result as any).compatibility?.overall}</p>
        </div>
      )}
    </div>
  )
}
