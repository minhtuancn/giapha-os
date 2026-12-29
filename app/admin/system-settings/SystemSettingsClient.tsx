// apps/web/app/admin/system-settings/SystemSettingsClient.tsx
'use client'

import { useState } from 'react'
import { updatePlanLimit, setFamilyTemplate } from './actions'
import {FloppyDisk, CircleNotch, Trash, ArrowSquareOut} from "@phosphor-icons/react/ssr"
import Link from 'next/link'
import { useTranslations } from 'next-intl'

type PlanLimits = { free: number | null; pro: number | null; enterprise: number | null }
type TemplateFamilySummary = { id: string; name: string; slug: string; memberCount: number }

interface Props {
  planLimits: PlanLimits
  templateFamilies: TemplateFamilySummary[]
}

export default function SystemSettingsClient({ planLimits, templateFamilies }: Props) {
  const t = useTranslations('admin')
  const [activeTab, setActiveTab] = useState<'limits' | 'community'>('limits')

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 border-b border-stone-200 dark:border-stone-700 mb-6">
        {(['limits', 'community'] as const).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                : 'border-transparent text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 dark:text-stone-400'
            }`}
          >
            {t(`systemSettings.tabs.${tab}`)}
          </button>
        ))}
      </div>

      {activeTab === 'limits' && (
        <PlanLimitsTab initialLimits={planLimits} />
      )}
      {activeTab === 'community' && (
        <CommunityFamiliesTab families={templateFamilies} />
      )}
    </div>
  )
}

// ── Tab 1: Plan Limits ────────────────────────────────────────────────────────

function PlanLimitsTab({ initialLimits }: { initialLimits: PlanLimits }) {
  const t = useTranslations('admin')
  const [limits, setLimits] = useState({
    free: initialLimits.free?.toString() ?? '',
    pro: initialLimits.pro?.toString() ?? '',
    enterprise: initialLimits.enterprise?.toString() ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  async function handleSave() {
    setSaving(true)
    setMessage(null)

    const plans: Array<'free' | 'pro' | 'enterprise'> = ['free', 'pro', 'enterprise']
    for (const plan of plans) {
      const raw = limits[plan].trim()
      const count = raw === '' ? null : parseInt(raw, 10)
      if (raw !== '' && (isNaN(count!) || count! < 0)) {
        setMessage({ type: 'error', text: t('systemSettings.invalidPlanLimit', { plan }) })
        setSaving(false)
        return
      }
      const result = await updatePlanLimit(plan, count)
      if (result.error) {
        setMessage({ type: 'error', text: result.error })
        setSaving(false)
        return
      }
    }

    setSaving(false)
    setMessage({ type: 'success', text: t('systemSettings.saveSuccess') })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t('systemSettings.limitsDescription')}
      </p>

      {message && (
        <div className={`px-4 py-2 rounded-lg text-sm ${
          message.type === 'error'
            ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400'
            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
        {(['free', 'pro', 'enterprise'] as const).map(plan => (
          <div key={plan} className="flex items-center gap-4 p-4">
            <span className="w-24 text-sm font-medium text-stone-700 dark:text-stone-300">
              {t(`systemSettings.plans.${plan}`)}
            </span>
            <input
              type="number"
              min="1"
              value={limits[plan]}
              onChange={e => setLimits(l => ({ ...l, [plan]: e.target.value }))}
              placeholder={t('systemSettings.unlimitedPlaceholder')}
              className="w-36 px-3 py-1.5 border border-stone-300 dark:border-stone-600 rounded-lg bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {saving ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk weight="duotone" size={14} aria-hidden="true" />}
        {saving ? t('systemSettings.saving') : t('systemSettings.save')}
      </button>
    </div>
  )
}

// ── Tab 2: Community Families ─────────────────────────────────────────────────

function CommunityFamiliesTab({ families: initialFamilies }: { families: TemplateFamilySummary[] }) {
  const t = useTranslations('admin')
  const [families, setFamilies] = useState(initialFamilies)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function handleRemoveTemplate(familyId: string) {
    setRemoving(familyId)
    setError('')
    const result = await setFamilyTemplate(familyId, false)
    setRemoving(null)
    if (result.error) { setError(result.error); return }
    setFamilies(f => f.filter(x => x.id !== familyId))
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-500 dark:text-stone-400">
        {t('systemSettings.communityDescriptionPrefix')} (<code className="text-xs">/families/community</code>).
        {t('systemSettings.communityDescriptionSuffix')}{' '}
        <code className="text-xs">is_template</code>.
      </p>

      {error && (
        <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
      )}

      {families.length === 0 ? (
        <p className="text-stone-500 dark:text-stone-400 text-sm py-4">{t('systemSettings.noCommunityFamilies')}</p>
      ) : (
        <div className="bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-700">
          {families.map(f => (
            <div key={f.id} className="flex items-center gap-3 p-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-stone-800 dark:text-stone-100 text-sm truncate">{f.name}</p>
                <p className="text-xs text-stone-500 dark:text-stone-400">{t('systemSettings.familySummary', { slug: f.slug, count: f.memberCount })}</p>
              </div>
              <Link
                href={`/f/${f.slug}/dashboard`}
                className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors dark:hover:text-teal-400"
                title={t('systemSettings.openDashboard')}
              >
                <ArrowSquareOut weight="duotone" size={14} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => handleRemoveTemplate(f.id)}
                disabled={removing === f.id}
                title={t('systemSettings.removeFromCommunity')}
                className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 rounded-lg transition-colors disabled:opacity-50"
              >
                {removing === f.id ? <CircleNotch size={12} className="animate-spin" /> : <Trash weight="duotone" size={12} aria-hidden="true" />}
                {t('systemSettings.removeFromCommunity')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
