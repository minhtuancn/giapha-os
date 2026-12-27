import { getDb } from "@/lib/db";
import { getIsAdmin } from '@/utils/auth/queries'
import {} from '@/lib/db'
import { redirect } from 'next/navigation'
import {Shield} from "@phosphor-icons/react/ssr"
import PrivacySettingsClient from './PrivacySettingsClient'
import { DEFAULT_FIELD_PRIVACY } from '@/utils/privacy'
import { getTranslations } from 'next-intl/server'

export const dynamic = 'force-dynamic'

export default async function AdminPrivacyPage() {
  const t = await getTranslations('admin')
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const db = getDb()
  const { data: settings } = await db
    .from('system_settings')
    .select('key, value')
    .eq('key', 'field_privacy')
    .single()

  const currentSettings: Record<string, string> = {}
  if (settings?.value) {
    try {
      const parsed = typeof settings.value === 'string'
        ? JSON.parse(settings.value)
        : settings.value
      Object.assign(currentSettings, parsed)
    } catch {}
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Shield weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t('privacy.title')}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t('privacy.description')}
          </p>
        </div>
      </div>

      <PrivacySettingsClient
        defaultSettings={DEFAULT_FIELD_PRIVACY}
        currentSettings={currentSettings}
      />
    </div>
  )
}
