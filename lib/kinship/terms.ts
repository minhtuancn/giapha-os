// lib/kinship/terms.ts
// Server-side only — uses unstable_cache for 1-hour caching.

import { unstable_cache } from 'next/cache'
import { getDb , getDb} from "@/lib/db"
import type { KinshipRegion, KinshipTermsMap } from '@/types'

export type { KinshipRegion, KinshipTermsMap }

/**
 * Returns the effective KinshipRegion given a user preference and a family default.
 * Priority: userPreference > familyDefault > 'bac'
 * Falls back to next option when a value is null/undefined/invalid.
 */
export function resolveKinshipRegion(
  userPreference: string | null | undefined,
  familyDefault: string,
): KinshipRegion {
  // Exclude 'default' from user-facing regions — it is an internal fallback key
  const userRegions: ReadonlySet<string> = new Set(['bac', 'trung', 'nam'])
  if (userPreference && userRegions.has(userPreference)) {
    return userPreference as KinshipRegion
  }
  if (familyDefault && userRegions.has(familyDefault)) {
    return familyDefault as KinshipRegion
  }
  return 'bac'
}

/**
 * Loads kinship terms for a region from the database.
 * Falls back to 'default' region when the requested region has no rows.
 * Results are cached per region for 1 hour and tagged with 'kinship-terms'.
 */
export const getKinshipTerms = unstable_cache(
  async (region: KinshipRegion): Promise<KinshipTermsMap> => {
    const db = getDb()

    const { data: rows } = await db
      .from('kinship_terms')
      .select('term_key,male_term,female_term')
      .eq('region', region)
      .execute()

    // If no rows found for this region, fall back to 'default'
    let source = rows
    if (!source || source.length === 0) {
      const { data: defaultRows } = await db
        .from('kinship_terms')
        .select('term_key,male_term,female_term')
        .eq('region', 'default')
        .execute()
      source = defaultRows ?? []
    }

    const map: KinshipTermsMap = {}
    for (const row of source) {
      map[row.term_key as string] = {
        male: row.male_term as string,
        female: row.female_term as string,
      }
    }
    return map
  },
  ['kinship-terms'],
  { revalidate: 3600, tags: ['kinship-terms'] },
)
