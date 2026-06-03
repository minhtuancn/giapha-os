'use server'

import { getIsAdmin } from '@/utils/auth/queries'
import { getDb , getDb} from "@/lib/db"
import { revalidatePath } from 'next/cache'

export async function saveFieldPrivacy(
  settings: Record<string, string>,
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  const db = getDb()
  const { error } = await db
    .from('system_settings')
    .upsert(
      { key: 'field_privacy', value: settings, updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    )
    .execute()

  if (error) return { error }
  revalidatePath('/admin/privacy')
  return {}
}
