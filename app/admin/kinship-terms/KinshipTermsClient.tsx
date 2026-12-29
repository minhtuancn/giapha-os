// app/admin/kinship-terms/KinshipTermsClient.tsx
'use client'

import { useState, useTransition } from 'react'
import { upsertKinshipTerm, resetRegionTerms } from './actions'
import {FloppyDisk, CircleNotch, ArrowCounterClockwise} from "@phosphor-icons/react/ssr"
import type { KinshipRegion } from '@/types'
import { useTranslations } from 'next-intl'

export type KinshipTermRow = {
  term_key: string
  male_term: string
  female_term: string
  description: string | null
}

interface Props {
  initialTermsByRegion: Record<KinshipRegion, KinshipTermRow[]>
  defaultTerms: KinshipTermRow[]
}

const EDITABLE_REGIONS: KinshipRegion[] = ['bac', 'trung', 'nam']

export default function KinshipTermsClient({ initialTermsByRegion, defaultTerms }: Props) {
  const t = useTranslations('admin')
  const [activeRegion, setActiveRegion] = useState<KinshipRegion>('bac')

  return (
    <div>
      <div className="flex gap-1 border-b border-stone-200 mb-6 dark:border-stone-700">
        {EDITABLE_REGIONS.map((region) => (
          <button
            key={region}
            type="button"
            onClick={() => setActiveRegion(region)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeRegion === region
                ? 'border-amber-500 text-amber-700 dark:text-amber-300'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            {t('kinshipTerms.region', { region: t(`kinshipTerms.regions.${region}`) })}
          </button>
        ))}
      </div>

      <RegionTermsTab
        key={activeRegion}
        region={activeRegion}
        regionTerms={initialTermsByRegion[activeRegion] ?? []}
        defaultTerms={defaultTerms}
        t={t}
      />
    </div>
  )
}

// ── Per-region tab ────────────────────────────────────────────────────────────

interface RegionTabProps {
  region: KinshipRegion
  regionTerms: KinshipTermRow[]
  defaultTerms: KinshipTermRow[]
  t: ReturnType<typeof useTranslations>
}

function RegionTermsTab({ region, regionTerms, defaultTerms, t }: RegionTabProps) {
  const merged: KinshipTermRow[] = defaultTerms.map((dt) => {
    const override = regionTerms.find((r) => r.term_key === dt.term_key)
    return override ?? dt
  })

  const [rows, setRows] = useState<KinshipTermRow[]>(merged)
  const [saving, setSaving] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleChange(termKey: string, field: 'male_term' | 'female_term', value: string) {
    setRows((prev) =>
      prev.map((r) => (r.term_key === termKey ? { ...r, [field]: value } : r)),
    )
  }

  async function handleSaveRow(termKey: string) {
    const row = rows.find((r) => r.term_key === termKey)
    if (!row) return
    setSaving(termKey)
    setMessage(null)
    const result = await upsertKinshipTerm(region, termKey, row.male_term, row.female_term)
    setSaving(null)
    if (result.error) {
      setMessage({ type: 'error', text: result.error })
    } else {
      setMessage({ type: 'success', text: t('kinshipTerms.saveSuccess', { term: termKey }) })
    }
  }

  function handleReset() {
    startTransition(async () => {
      setMessage(null)
      const result = await resetRegionTerms(region)
      if (result.error) {
        setMessage({ type: 'error', text: result.error })
      } else {
        setRows(defaultTerms)
        setMessage({ type: 'success', text: t('kinshipTerms.resetSuccess') })
      }
    })
  }

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            message.type === 'error'
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex justify-between items-center">
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {t('kinshipTerms.instructions')}
        </p>
        <button
          type="button"
          onClick={handleReset}
          disabled={isPending}
          className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-rose-600 disabled:opacity-50 transition-colors dark:text-stone-400 dark:hover:text-rose-400"
        >
          {isPending ? (
            <CircleNotch className="size-4 animate-spin" />
          ) : (
            <ArrowCounterClockwise weight="duotone" className="size-4" />
          )}
          {t('kinshipTerms.reset')}
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-700">
        <table className="table-cards w-full text-sm">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
              <th className="text-left px-4 py-3 font-medium text-stone-600 w-1/3 dark:text-stone-300">{t('kinshipTerms.columns.key')}</th>
              <th className="text-left px-4 py-3 font-medium text-stone-600 w-1/4 dark:text-stone-300">{t('kinshipTerms.columns.male')}</th>
              <th className="text-left px-4 py-3 font-medium text-stone-600 w-1/4 dark:text-stone-300">{t('kinshipTerms.columns.female')}</th>
              <th className="px-4 py-3 w-16" />
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
            {rows.map((row) => (
              <tr key={row.term_key} className="hover:bg-stone-50/50 dark:hover:bg-stone-700/50">
                <td data-label={t('kinshipTerms.columns.key')} className="px-4 py-2.5">
                  <span className="font-mono text-xs text-stone-500 dark:text-stone-400">{row.term_key}</span>
                  {row.description && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{row.description}</p>
                  )}
                </td>
                <td data-label={t('kinshipTerms.columns.male')} className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.male_term}
                    onChange={(e) => handleChange(row.term_key, 'male_term', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 dark:border-stone-700 dark:bg-stone-800"
                    aria-label={t('kinshipTerms.maleTermAria', { term: row.term_key })}
                  />
                </td>
                <td data-label={t('kinshipTerms.columns.female')} className="px-4 py-2.5">
                  <input
                    type="text"
                    value={row.female_term}
                    onChange={(e) => handleChange(row.term_key, 'female_term', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 dark:border-stone-700 dark:bg-stone-800"
                    aria-label={t('kinshipTerms.femaleTermAria', { term: row.term_key })}
                  />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleSaveRow(row.term_key)}
                    disabled={saving === row.term_key}
                    className="flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-2.5 py-1.5 text-xs font-medium transition-colors"
                    aria-label={t('kinshipTerms.saveAria', { term: row.term_key })}
                  >
                    {saving === row.term_key ? (
                      <CircleNotch className="size-3.5 animate-spin" />
                    ) : (
                      <FloppyDisk weight="duotone" className="size-3.5" />
                    )}
                    {t('kinshipTerms.save')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
