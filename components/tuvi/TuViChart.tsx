'use client'

import { useState, useEffect, useCallback } from 'react'
import type { LaSoData } from '@/lib/tuvi'
import TuViPalaceCard from './TuViPalaceCard'
import TuViInfoPanel from './TuViInfoPanel'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function TuViChart({ memberId }: { memberId?: string }) {
  const t = useTranslations('tuVi')
  const [chart, setChart] = useState<LaSoData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadChart = useCallback(async (id: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await customFetch('/api/v1/tuvi/chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: id }),
      })
      const data = await res.json()
      if (data.success) {
        setChart(data.chart)
      } else {
        setError(t('loadError'))
      }
    } catch {
      setError(t('networkError'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (memberId) {
      loadChart(memberId)
    }
  }, [memberId, loadChart])

  if (!memberId) return <div className="text-center py-8 text-gray-500 dark:text-stone-400">{t('selectMember')}</div>
  if (loading) return <div className="text-center py-8">{t('loadingChart')}</div>
  if (error) return <div className="text-red-500 text-center py-8">{error}</div>
  if (!chart) return null

  return (
    <div className="grid grid-cols-4 gap-2 max-w-4xl mx-auto">
      {chart.palaces.slice(0, 4).map(c => (
        <TuViPalaceCard key={c.id} cung={c} />
      ))}
      {chart.palaces[4] && <TuViPalaceCard cung={chart.palaces[4]} />}
      <TuViInfoPanel info={chart.info} />
      {chart.palaces[5] && <TuViPalaceCard cung={chart.palaces[5]} />}
      {chart.palaces.slice(6, 10).map(c => (
        <TuViPalaceCard key={c.id} cung={c} />
      ))}
    </div>
  )
}
