import { cache } from 'react'
import { createClient } from '@/utils/supabase/server'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { cookies } from 'next/headers'
import { Family, FamilyMember, FamilyMemberRole, FamilyWithRole } from '@/types'

// ── Role weights ──────────────────────────────────────────────────────────────

const ROLE_WEIGHTS: Record<FamilyMemberRole, number> = {
  owner:  4,
  admin:  3,
  editor: 2,
  member: 1,
}

// ── Pure helpers (testable without Supabase) ──────────────────────────────────

/**
 * Returns true if userRole meets or exceeds minRole.
 * Example: hasMinRole('admin', 'editor') → true
 */
export function hasMinRole(
  userRole: FamilyMemberRole,
  minRole: FamilyMemberRole
): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[minRole]
}

/**
 * Returns true if the user can create another family.
 * maxFamilies=null means unlimited.
 */
export function checkFamilyLimit(
  currentCount: number,
  maxFamilies: number | null
): boolean {
  if (maxFamilies === null) return true
  return currentCount < maxFamilies
}

/**
 * Converts a display name to a URL-friendly slug.
 * Preserves Vietnamese characters.
 * Example: "Họ Nguyễn Ninh Bình" → "họ-nguyễn-ninh-bình"
 */
export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ── Supabase queries ──────────────────────────────────────────────────────────

/** Look up a family by its URL slug. Returns null if not found or archived/deleted. */
export const getFamilyBySlug = cache(async (slug: string): Promise<Family | null> => {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('families')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()
  if (error && error.code !== 'PGRST116') console.error('getFamilyBySlug error:', error)
  return data ?? null
})

/**
 * Like getFamilyBySlug but fetches families of any status.
 * Used in delete/restore flows where the family may be archived.
 * Uses service role to bypass RLS on non-active families.
 */
export const getFamilyBySlugForManagement = cache(async function getFamilyBySlugForManagement(
  slug: string
): Promise<Family | null> {
  const db = createServiceRoleClient()
  const { data, error } = await db
    .from('families')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error && error.code !== 'PGRST116') console.error('[getFamilyBySlugForManagement]', error)
  return data as Family | null
})

/** Get a user's membership record for a specific family. */
export const getFamilyMembership = cache(async function getFamilyMembership(
  userId: string,
  familyId: string
): Promise<FamilyMember | null> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .eq('family_id', familyId)
    .single()
  if (error && error.code !== 'PGRST116') console.error('getFamilyMembership error:', error)
  return data ?? null
})

/** Get all active families for a user, including the user's role in each. */
export async function getUserFamilies(userId: string): Promise<FamilyWithRole[]> {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)
  const { data, error } = await supabase
    .from('family_members')
    .select('role, families!inner(*)')
    .eq('user_id', userId)
    .eq('families.status', 'active')
  if (error && error.code !== 'PGRST116') console.error('getUserFamilies error:', error)
  if (!data) return []
  return data
    .filter((d) => d.families)
    .map((d) => ({ ...(d.families as unknown as Family), my_role: d.role as FamilyMemberRole }))
}

/** Get the plan-based family limit for a user from system_settings. */
export async function getFamilyLimit(plan: string): Promise<number | null> {
  const supabase = createServiceRoleClient()
  const key = `${plan}_plan_max_families`
  const { data, error } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', key)
    .single()
  if (error && error.code !== 'PGRST116') console.error('getFamilyLimit error:', error)
  if (!data) return 2 // safe default
  return (data.value as { count: number | null }).count
}
