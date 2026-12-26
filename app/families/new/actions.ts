"use server"
import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";
// apps/web/app/families/new/actions.ts

import { getUser } from '@/utils/auth/queries'
import { getUserFamilies, getFamilyLimit, checkFamilyLimit } from '@/utils/familyAuth'
import { emailInvitations } from '@/lib/notifications/invitations'
import { slugify } from '@/utils/slugify'
import { randomBytes } from 'crypto'
import { revalidatePath } from 'next/cache'

export interface CreateFamilyInput {
  name: string
  slug: string
  description?: string
  /** Clan ancestor death anniversary (giỗ tổ) — lunar month/day. Defaults to 12th of 1st lunar month (12 Tết). */
  gioToLunarMonth?: number
  gioToLunarDay?: number
  gioToName?: string
  /** First person of the tree, as typed in the wizard; skipped without a name. */
  founder?: { name: string; gender: string; birthYear: string; deathYear: string }
  /** Addresses to invite, separated by spaces, commas or new lines. */
  inviteEmails?: string
}

const MAX_WIZARD_INVITATIONS = 50

function parseYear(value: string): number | null {
  const year = Number.parseInt(value, 10)
  return year >= 1 && year <= new Date().getFullYear() ? year : null
}

export async function checkSlugAvailable(slug: string): Promise<boolean> {
  const user = await getUser()
  if (!user) return false
  const db = getDb()
  const { data } = await db.from('families').select('id').eq('slug', slug).maybeSingle()
  return data === null
}

export async function createFamily(
  input: CreateFamilyInput
): Promise<{ error?: string; slug?: string; familyId?: string; invited?: number }> {
  const user = await getUser()
  if (!user) return { error: await actionError("notLoggedIn") }

  const trimmedName = input.name.trim()
  if (trimmedName.length < 3) return { error: await actionError("familyNameTooShort") }
  if (trimmedName.length > 120) return { error: await actionError("familyNameTooLong") }

  // Check family creation limit
  const db = getDb()
  const { data: subscription } = await db
    .from('subscriptions')
    .select('plan')
    .eq('is_active', true)
    .maybeSingle()
  const plan = subscription?.plan ?? 'free'
  const limit = await getFamilyLimit(plan)
  const existing = await getUserFamilies(user.id)
  if (!checkFamilyLimit(existing.length, limit)) {
    return { error: await actionError("familyLimit", { limit: limit ?? 0, plan }) }
  }

  // Validate slug uniqueness
  // Names in scripts without Latin letters leave nothing to build a slug from
  const finalSlug = slugify(input.slug || input.name) || `gia-pha-${randomBytes(3).toString('hex')}`

  const { data: existingSlug } = await db.from('families').select('id').eq('slug', finalSlug).maybeSingle()
  const slugFree = existingSlug === null
  if (!slugFree) return { error: await actionError("slugTaken") }

  // Giỗ tổ (clan ancestor day) — default 12th of 1st lunar month (12 Tết)
  const gioToMonth = input.gioToLunarMonth ?? 1
  const gioToDay = input.gioToLunarDay ?? 12
  const gioToName = (input.gioToName?.trim() || 'Giỗ tổ dòng họ')

  const founderName = input.founder?.name.trim()
  const emails = [...new Set((input.inviteEmails ?? '').toLowerCase().split(/[\s,;]+/))]
    .filter((email) => /^[^@]+@[^@]+\.[^@]+$/.test(email))
    .slice(0, MAX_WIZARD_INVITATIONS)

  const invitations = emails.map((email) => ({ email, token: randomBytes(32).toString('hex') }))

  try {
    const familyId = await db.transaction(async (tx) => {
      const { data: family, error } = await tx
        .from('families')
        .insert({
          name: trimmedName,
          slug: finalSlug,
          description: input.description?.trim() || null,
          created_by: user.id,
          is_public: false,
          is_template: false,
          status: 'active',
          gio_to_lunar_month: gioToMonth,
          gio_to_lunar_day: gioToDay,
          gio_to_name: gioToName,
        })
        .select('id')
        .single()
      if (error || !family) throw new Error(error ?? 'families insert returned no row')

      const owner = await tx
        .from('family_members')
        .insert({ family_id: family.id, user_id: user.id, role: 'owner' })
        .execute()
      if (owner.error) throw new Error(owner.error)

      if (input.founder && founderName) {
        const deathYear = parseYear(input.founder.deathYear)
        const founder = await tx
          .from('persons')
          .insert({
            family_id: family.id,
            full_name: founderName,
            gender: ['male', 'female'].includes(input.founder.gender) ? input.founder.gender : 'other',
            birth_year: parseYear(input.founder.birthYear),
            death_year: deathYear,
            is_deceased: deathYear !== null,
            generation: 1,
          })
          .execute()
        if (founder.error) throw new Error(founder.error)
      }

      if (emails.length > 0) {
        const inserted = await tx
          .from('invitations')
          .insert(
            invitations.map((invitation) => ({
              ...invitation,
              family_id: family.id,
              invited_by: user.id,
              role: 'member',
            })),
          )
          .execute()
        if (inserted.error) throw new Error(inserted.error)
      }
      return family.id as string
    })

    await emailInvitations(invitations, { name: trimmedName }, user.id)
    revalidatePath('/families')
    return { slug: finalSlug, familyId, invited: emails.length }
  } catch (error) {
    console.error('createFamily failed:', error)
    return { error: await actionError("createFamilyFailed") }
  }
}
