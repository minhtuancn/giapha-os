'use client'

import { useState, useEffect, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { customFetch } from "@/utils/api/fetch";

interface ApiKey {
  id: string
  family_id: string
  name: string
  key_prefix: string
  permissions: string[]
  quota_limit: number
  quota_used: number
  quota_period: string
  is_active: boolean
  expires_at: string | null
  last_used_at: string | null
  created_at: string
}

export default function AdminApiKeysPage() {
  const t = useTranslations('admin')
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newKey, setNewKey] = useState<{ plainKey: string; family_id: string; name: string; quota_limit: number } | null>(null)

  const loadKeys = useCallback(async () => {
    const res = await customFetch('/api/v1/admin/api-keys')
    const json = await res.json()
    return json.data || []
  }, [])

  useEffect(() => {
    let cancelled = false
    loadKeys().then(data => { if (!cancelled) { setKeys(data); setLoading(false) } })
    return () => { cancelled = true }
  }, [loadKeys])

  const createKey = async (form: FormData) => {
    const res = await customFetch('/api/v1/admin/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        family_id: form.get('family_id'),
        name: form.get('name'),
        quota_limit: parseInt(form.get('quota_limit') as string) || 1000,
      }),
    })
    const json = await res.json()
    if (json.plainKey) {
      setNewKey({ plainKey: json.plainKey, family_id: form.get('family_id') as string, name: form.get('name') as string, quota_limit: parseInt(form.get('quota_limit') as string) || 1000 })
      setShowCreate(false)
      setKeys(await loadKeys())
    }
  }

  const toggleKey = async (id: string, active: boolean) => {
    await customFetch(`/api/v1/admin/api-keys/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: active }),
    })
    setKeys(await loadKeys())
  }

  if (loading) return <div className="p-6">{t('apiKeys.loading')}</div>

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('apiKeys.title')}</h1>
        <button onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm">
          {t('apiKeys.createNew')}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={e => { e.preventDefault(); createKey(new FormData(e.target as HTMLFormElement)) }}
          className="bg-white rounded-xl border p-4 space-y-3 dark:bg-stone-800">
          <input name="family_id" placeholder={t('apiKeys.familyIdPlaceholder')} required className="w-full border rounded px-3 py-2 text-sm" />
          <input name="name" placeholder={t('apiKeys.namePlaceholder')} className="w-full border rounded px-3 py-2 text-sm" />
          <input name="quota_limit" type="number" defaultValue={1000} className="w-full border rounded px-3 py-2 text-sm" />
          <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm">{t('apiKeys.create')}</button>
        </form>
      )}

      {newKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 dark:bg-amber-900/30 dark:border-amber-800">
          <p className="font-bold text-amber-800 dark:text-amber-300">{t('apiKeys.createdNotice')}</p>
          <div className="bg-white rounded p-3 font-mono text-sm select-all dark:bg-stone-800">{newKey.plainKey}</div>
          <p className="text-xs text-amber-600 dark:text-amber-400">{t('apiKeys.createdWarning')}</p>
          <button onClick={() => setNewKey(null)} className="text-sm text-teal-600 dark:text-teal-400">{t('apiKeys.copied')}</button>
        </div>
      )}

      <div className="bg-white rounded-xl border overflow-hidden dark:bg-stone-800">
        <table className="table-cards w-full text-sm">
          <thead className="bg-stone-50 dark:bg-stone-800/60">
            <tr>
              <th className="p-3 text-left">{t('apiKeys.columns.name')}</th>
              <th className="p-3 text-left">{t('apiKeys.columns.family')}</th>
              <th className="p-3 text-left">{t('apiKeys.columns.key')}</th>
              <th className="p-3 text-right">{t('apiKeys.columns.quota')}</th>
              <th className="p-3 text-center">{t('apiKeys.columns.status')}</th>
              <th className="p-3 text-center">{t('apiKeys.columns.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {keys.map(k => (
              <tr key={k.id} className="border-t">
                <td data-label={t('apiKeys.columns.name')} className="p-3">{k.name || '—'}</td>
                <td data-label={t('apiKeys.columns.family')} className="p-3 font-mono text-xs">{k.family_id.slice(0, 8)}...</td>
                <td data-label={t('apiKeys.columns.key')} className="p-3 font-mono text-xs">{k.key_prefix}...</td>
                <td data-label={t('apiKeys.columns.quota')} className="p-3 text-right">{k.quota_used}/{k.quota_limit}</td>
                <td data-label={t('apiKeys.columns.status')} className="p-3 text-center">
                  <span className={`px-2 py-0.5 rounded text-xs ${k.is_active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                    {k.is_active ? t('apiKeys.status.active') : t('apiKeys.status.inactive')}
                  </span>
                </td>
                <td data-label={t('apiKeys.columns.actions')} className="p-3 text-center">
                  <button onClick={() => toggleKey(k.id, !k.is_active)}
                    className={`text-xs px-2 py-1 rounded ${k.is_active ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400'}`}>
                    {k.is_active ? t('apiKeys.disable') : t('apiKeys.enable')}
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
