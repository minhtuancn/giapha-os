import { getDb } from "@/lib/db";
// apps/web/app/admin/system-settings/page.tsx
import { getIsAdmin } from '@/utils/auth/queries'
import { redirect } from 'next/navigation'
import { Settings } from 'lucide-react'
import SystemSettingsClient from './SystemSettingsClient'

type PlanLimits = {
  free: number | null
  pro: number | null
  enterprise: number | null
}

type TemplateFamilySummary = {
  id: string
  name: string
  slug: string
  memberCount: number
}

async function getPlanLimits(): Promise<PlanLimits> {
  const db = getDb()
  const { data } = await db
    .from('system_settings')
    .select('key, value')
    .in('key', ['free_plan_max_families', 'pro_plan_max_families', 'enterprise_plan_max_families'])
    .execute()

  const map: Record<string, number | null> = { free: 2, pro: 5, enterprise: null }
  for (const row of data ?? []) {
    const plan = row.key.replace('_plan_max_families', '') as 'free' | 'pro' | 'enterprise'
    map[plan] = (row.value as { count: number | null }).count
  }
  return map as PlanLimits
}

async function getTemplateFamilies(): Promise<TemplateFamilySummary[]> {
  const db = getDb()
  const { data: families } = await db
    .from('families')
    .select('id, name, slug')
    .eq('is_template', true)
    .order('name')
    .execute()

  if (!families || families.length === 0) return []

  const ids = families.map((f: any) => f.id)
  const { data: memberRows } = await db
    .from('family_members')
    .select('family_id')
    .in('family_id', ids)
    .execute()

  const counts = (memberRows ?? []).reduce<Record<string, number>>((acc: any, r: any) => {
    acc[r.family_id] = (acc[r.family_id] ?? 0) + 1
    return acc
  }, {})

  return families.map((f: any) => ({ ...f, memberCount: counts[f.id] ?? 0 }))
}

export default async function SystemSettingsPage() {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const [planLimits, templateFamilies] = await Promise.all([
    getPlanLimits(),
    getTemplateFamilies(),
  ])

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Settings className="size-6 text-stone-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            System Settings
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Cấu hình giới hạn gia phả và gia phả cộng đồng
          </p>
        </div>
      </div>
      <SystemSettingsClient
        planLimits={planLimits}
        templateFamilies={templateFamilies}
      />
    </div>
  )
}
