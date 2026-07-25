// apps/web/app/families/community/CloneFamilyButton.tsx
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cloneFamily } from './actions'
import { useTranslations } from 'next-intl'
import {Copy, CircleNotch} from "@phosphor-icons/react/ssr"

export default function CloneFamilyButton({ slug }: { slug: string }) {
  const t = useTranslations('community')
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleClone() {
    setLoading(true)
    setError('')
    const result = await cloneFamily(slug)
    setLoading(false)
    if (result.error) { setError(result.error); return }
    router.push(`/f/${result.slug}/dashboard`)
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClone}
        disabled={loading}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors disabled:opacity-50"
      >
        {loading ? <CircleNotch size={12} className="animate-spin" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
        {loading ? t('cloning') : t('clone')}
      </button>
      {error && <p className="text-xs text-red-500 mt-1 max-w-[140px]">{error}</p>}
    </div>
  )
}
