'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

interface Member { id: string; full_name: string; birth_year: number | null }

export default function TuViCompare({ members }: { members: Member[] }) {
  const t = useTranslations('tuVi')
  const [id1, setId1] = useState('')
  const [id2, setId2] = useState('')
  const [result, setResult] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const compare = async () => {
    if (!id1 || !id2) return
    setLoading(true)
    setFailed(false)
    try {
      const res = await customFetch('/api/v1/tuvi/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId1: id1, memberId2: id2 }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setResult(data)
    } catch {
      setResult(null)
      setFailed(true)
    }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        {([['firstMember', id1, setId1], ['secondMember', id2, setId2]] as const).map(([label, value, setValue]) => (
          <select
            key={label}
            aria-label={t(label)}
            value={value}
            onChange={e => setValue(e.target.value)}
            className="border p-2 rounded min-w-0 flex-1 text-sm dark:border-stone-600 dark:bg-stone-800"
          >
            <option value="">{t(label)}</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>
                {m.full_name}{m.birth_year ? ` (${m.birth_year})` : ''}
              </option>
            ))}
          </select>
        ))}
        <button onClick={compare} disabled={loading || !id1 || !id2} className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm disabled:opacity-50">
          {loading ? t('comparing') : t('compare')}
        </button>
      </div>
      {failed && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{t('compareFailed')}</p>}
      {result && (
        <div className="bg-stone-50 rounded-lg p-4 text-sm space-y-2 dark:bg-stone-800">
          <p><strong>{t('element')}</strong> {(result as any).compatibility?.menh}</p>
          <p><strong>{t('heavenlyStemsEarthlyBranches')}</strong> {(result as any).compatibility?.canChi}</p>
          <p><strong>{t('spouse')}</strong> {(result as any).compatibility?.phuThe}</p>
          <p><strong>{t('overview')}</strong> {(result as any).compatibility?.overall}</p>
        </div>
      )}
    </div>
  )
}
