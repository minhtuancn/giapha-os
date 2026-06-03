// app/admin/kinship-terms/actions.ts
'use server'

import { getIsAdmin } from '@/utils/auth/queries'
import { getDb , getDb} from "@/lib/db"
import { revalidateTag } from 'next/cache'
import type { KinshipRegion } from '@/types'

export async function upsertKinshipTerm(
  region: KinshipRegion,
  termKey: string,
  maleTerm: string,
  femaleTerm: string,
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  if (!['bac', 'trung', 'nam', 'default'].includes(region)) {
    return { error: 'Invalid region' }
  }
  if (!termKey.trim() || !maleTerm.trim() || !femaleTerm.trim()) {
    return { error: 'termKey, maleTerm, and femaleTerm are required' }
  }

  const db = getDb()
  const { error } = await db
    .from('kinship_terms')
    .upsert(
      {
        region,
        term_key: termKey,
        male_term: maleTerm.trim(),
        female_term: femaleTerm.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'region,term_key' },
    )
    .execute()

  if (error) return { error }
  revalidateTag('kinship-terms', { expire: 0 })
  return {}
}

export async function resetRegionTerms(
  region: KinshipRegion,
): Promise<{ error?: string }> {
  const isAdmin = await getIsAdmin()
  if (!isAdmin) return { error: 'Unauthorized' }

  if (!['bac', 'trung', 'nam'].includes(region)) {
    return { error: 'Can only reset bac, trung, or nam — not default' }
  }

  const db = getDb()
  const { error } = await db
    .from('kinship_terms')
    .delete()
    .eq('region', region)
    .execute()

  if (error) return { error }
  revalidateTag('kinship-terms', { expire: 0 })
  return {}
}
