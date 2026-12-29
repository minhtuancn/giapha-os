'use client'

import { useState } from 'react'
import {FloppyDisk, Eye, EyeSlash, UsersThree} from "@phosphor-icons/react/ssr"
import { PRIVACY_FIELDS } from '@/types'
import type { PrivacyField } from '@/types'
import { saveFieldPrivacy } from './actions'
import { useTranslations } from 'next-intl'

interface Props {
  defaultSettings: Record<PrivacyField, string>
  currentSettings: Record<string, string>
}

const LEVEL_ICONS: Record<string, typeof Eye> = {
  public: Eye,
  members: UsersThree,
  admin: EyeSlash,
}

const LEVEL_COLORS: Record<string, string> = {
  public: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-900/30 dark:border-emerald-800',
  members: 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-900/30 dark:border-amber-800',
  admin: 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800',
}

export default function PrivacySettingsClient({ defaultSettings, currentSettings }: Props) {
  const t = useTranslations('admin')
  const [settings, setSettings] = useState<Record<string, string>>(() => {
    const merged: Record<string, string> = {}
    for (const field of PRIVACY_FIELDS) {
      merged[field] = currentSettings[field] ?? defaultSettings[field]
    }
    return merged
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  function handleChange(field: string, value: string) {
    setSettings((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    setSaving(true)
    setMessage(null)
    const result = await saveFieldPrivacy(settings)
    if (result.error) {
      setMessage({ type: 'error', text: t('privacy.saveError') })
    } else {
      setMessage({ type: 'success', text: t('privacy.saveSuccess') })
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            message.type === 'success' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden dark:border-stone-700 dark:bg-stone-800">
        <table className="table-cards w-full text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-stone-600 dark:text-stone-300">{t('privacy.columns.field')}</th>
              <th className="text-left px-4 py-3 font-medium text-stone-600 dark:text-stone-300">{t('privacy.columns.visibility')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
            {PRIVACY_FIELDS.map((field) => {
              const level = settings[field]
              return (
                <tr key={field} className="hover:bg-stone-50 dark:hover:bg-stone-700">
                  <td data-label={t('privacy.columns.field')} className="px-4 py-3">
                    <span className="text-stone-800 dark:text-stone-100">{t(`privacy.fields.${field}`)}</span>
                    <span className="text-xs text-stone-500 dark:text-stone-400 ml-2 font-mono">({field})</span>
                  </td>
                  <td data-label={t('privacy.columns.visibility')} className="px-4 py-3">
                    <div className="flex gap-2">
                      {(['public', 'members', 'admin'] as const).map((opt) => {
                        const IconBtn = LEVEL_ICONS[opt]
                        const isActive = level === opt
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleChange(field, opt)}
                            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                              isActive
                                ? LEVEL_COLORS[opt]
                                : 'text-stone-500 border-stone-200 hover:bg-stone-50 dark:text-stone-400 dark:border-stone-700 dark:hover:bg-stone-700'
                            }`}
                          >
                            <IconBtn className="size-3.5" />
                            {t(`privacy.levels.${opt}`)}
                          </button>
                        )
                      })}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 transition-colors"
        >
          <FloppyDisk weight="duotone" className="size-4" />
          {saving ? t('privacy.saving') : t('privacy.save')}
        </button>
      </div>
    </div>
  )
}
