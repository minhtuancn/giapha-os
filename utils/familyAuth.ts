import { cache } from 'react'
import { getDb} from "@/lib/db"
import { Family, FamilyMember, FamilyMemberRole, FamilyWithRole } from '@/types'

// ── Role weights ──────────────────────────────────────────────────────────────

const ROLE_WEIGHTS: Record<FamilyMemberRole, number> = {
  owner:  4,
  admin:  3,
  editor: 2,
  member: 1,
}

// ── Pure helpers ──────────────────────────────────────────────────────────────

export function hasMinRole(
  userRole: FamilyMemberRole,
  minRole: FamilyMemberRole
): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[minRole]
}

export function checkFamilyLimit(
  currentCount: number,
  maxFamilies: number | null
): boolean {
  if (maxFamilies === null) return true
  return currentCount < maxFamilies
}

export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Resolve the requested family only from the caller's already-authorized
 * memberships. A single membership can be selected implicitly; multiple
 * memberships require an explicit choice to avoid using the wrong family.
 */
export function resolveFamilyForUser(
  families: FamilyWithRole[],
  requestedFamily?: string,
): FamilyWithRole | null {
  if (requestedFamily) {
    return families.find(
      (family) => family.id === requestedFamily || family.slug === requestedFamily,
    ) ?? null;
  }
  return families.length === 1 ? families[0] : null;
}

export function canManageFamilyLineage(
  familyId: string | undefined,
  familyRole?: string,
  profileRole?: string,
): boolean {
  return Boolean(familyId) && (
    familyRole === "owner" ||
    familyRole === "admin" ||
    familyRole === "editor" ||
    profileRole === "admin" ||
    profileRole === "editor"
  );
}

// ── DB queries ────────────────────────────────────────────────────────────────

export const getFamilyBySlug = cache(async (slug: string): Promise<Family | null> => {
  const db = getDb()
  const { data, error } = await db
    .from('families')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyBySlug error:', error)
  return data as Family | null
})

export const getFamilyBySlugForManagement = cache(async function getFamilyBySlugForManagement(
  slug: string
): Promise<Family | null> {
  const db = getDb()
  const { data, error } = await db
    .from('families')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) console.error('[getFamilyBySlugForManagement]', error)
  return data as Family | null
})

export const getFamilyMembership = cache(async function getFamilyMembership(
  userId: string,
  familyId: string
): Promise<FamilyMember | null> {
  const db = getDb()
  const { data, error } = await db
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .eq('family_id', familyId)
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyMembership error:', error)
  return data as FamilyMember | null
})

export async function getUserFamilies(userId: string): Promise<FamilyWithRole[]> {
  const db = getDb()
  const { data, error } = await db
    .from('family_members')
    .select('role, family_id')
    .eq('user_id', userId)
    .execute()
  if (error) console.error('getUserFamilies error:', error)
  if (!data?.length) return []

  const familyIds = (data as { family_id: string; role: string }[]).map((d) => d.family_id)
  const { data: families } = await db
    .from('families')
    .select('*')
    .in('id', familyIds)
    .eq('status', 'active')
    .execute()

  if (!families?.length) return []
  return (families as Family[]).map((family) => {
    const membership = (data as { family_id: string; role: string }[]).find(
      (d) => d.family_id === family.id
    )
    return { ...family, my_role: (membership?.role ?? 'member') as FamilyMemberRole }
  })
}

export async function getFamilyLimit(plan: string): Promise<number | null> {
  const db = getDb()
  const key = `${plan}_plan_max_families`
  const { data, error } = await db
    .from('system_settings')
    .select('value')
    .eq('key', key)
    .single()
  if (error && error !== 'No rows found') console.error('getFamilyLimit error:', error)
  if (!data) return 2
  return (data.value as { count: number | null }).count
}
