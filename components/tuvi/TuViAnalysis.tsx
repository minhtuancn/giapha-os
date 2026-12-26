'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

export default function TuViAnalysis({ memberId }: { memberId: string }) {
  const t = useTranslations('tuVi')
  const [analysis, setAnalysis] = useState<Record<string, string> | null>(null)
  const [loading, setLoading] = useState(false)

  const loadAnalysis = async () => {
    setLoading(true)
    try {
      const res = await customFetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Phân tích lá số tử vi cho member ${memberId}`,
          memberId,
        }),
      })
      const data = await res.json()
      setAnalysis(data)
    } catch {
      setAnalysis(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <button
        onClick={loadAnalysis}
        disabled={loading}
        className="px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 text-sm"
      >
        {loading ? t('analysisLoading') : t('aiAnalysis')}
      </button>
      {analysis && (
        <div className="space-y-2 text-sm">
          {Object.entries(analysis).map(([key, val]) => (
            <p key={key}><strong>{key}:</strong> {val}</p>
          ))}
        </div>
      )}
    </div>
  )
}
