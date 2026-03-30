// apps/web/app/admin/system-settings/actions.ts
'use server'

import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'

export async function updatePlanLimit(
  plan: 'free' | 'pro' | 'enterprise',
  count: number | null
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = createServiceRoleClient()
  const key = `${plan}_plan_max_families`
  const { error } = await db
    .from('system_settings')
    .upsert({ key, value: { count }, updated_at: new Date().toISOString() })

  if (error) return { error: error.message }
  revalidatePath('/admin/system-settings')
  return {}
}

export async function setFamilyTemplate(
  familyId: string,
  isTemplate: boolean
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = createServiceRoleClient()
  const { error } = await db
    .from('families')
    .update({ is_template: isTemplate })
    .eq('id', familyId)

  if (error) return { error: error.message }
  revalidatePath('/admin/system-settings')
  revalidatePath('/families/community')
  return {}
}
