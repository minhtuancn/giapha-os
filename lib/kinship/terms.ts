// lib/kinship/terms.ts
// Server-side only — uses unstable_cache for 1-hour caching.

import { unstable_cache } from 'next/cache'
import { getDb} from "@/lib/db"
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

/** What the regions say differently. Words entered by the platform admin come first. */
const SAME = (word: string) => ({ male: word, female: word })
const REGIONAL: Record<string, KinshipTermsMap> = {
  bac: { maternal_elder: SAME('Bác') },
  trung: { father: SAME('Ba'), mother: SAME('Mạ'), paternal_elder_aunt: SAME('Cô') },
  nam: { father: SAME('Ba'), mother: SAME('Má'), paternal_elder_aunt: SAME('Cô') },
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
    const own = (rows ?? []).length > 0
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
    return own ? { ...REGIONAL[region], ...map } : { ...map, ...REGIONAL[region] }
  },
  ['kinship-terms'],
  { revalidate: 3600, tags: ['kinship-terms'] },
)

/** The words used for this reader: their own choice, or else that of the family. */
export async function kinshipTermsFor(familyId: string, userId?: string | null): Promise<KinshipTermsMap> {
  const db = getDb()
  const [{ data: family }, { data: own }] = await Promise.all([
    db.from('families').select('kinship_region').eq('id', familyId).maybeSingle(),
    userId ? db.from('user_preferences').select('kinship_region').eq('user_id', userId).maybeSingle() : { data: null },
  ])
  return getKinshipTerms(resolveKinshipRegion(own?.kinship_region, family?.kinship_region ?? ''))
}
