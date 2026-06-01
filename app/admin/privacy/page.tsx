import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import { Shield } from 'lucide-react'
import PrivacySettingsClient from './PrivacySettingsClient'
import { DEFAULT_FIELD_PRIVACY } from '@/utils/privacy'
import type { PrivacyField } from '@/types'

export const dynamic = 'force-dynamic'

export default async function AdminPrivacyPage() {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const db = createServiceRoleClient()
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
        <Shield className="size-6 text-indigo-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">Quyền riêng tư</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Cấu hình hiển thị thông tin thành viên ở trang công khai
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
