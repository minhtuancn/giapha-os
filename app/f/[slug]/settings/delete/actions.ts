"use server"
import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";
// apps/web/app/f/[slug]/settings/delete/actions.ts

import { getUser } from '@/utils/auth/queries'
import { getFamilyMembership, getFamilyBySlugForManagement } from '@/utils/familyAuth'
import {} from '@/lib/db'
import { revalidatePath } from 'next/cache'

async function assertOwner(slug: string) {
  const user = await getUser()
  if (!user) return { error: await actionError("notLoggedIn"), user: null, family: null }

  const family = await getFamilyBySlugForManagement(slug)
  if (!family) return { error: await actionError("familyNotFound"), user: null, family: null }

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership || membership.role !== 'owner') {
    return { error: await actionError("ownerOnly"), user: null, family: null }
  }

  return { error: null, user, family }
}

export async function archiveFamily(slug: string): Promise<{ error?: string }> {
  const { error, family, user } = await assertOwner(slug)
  if (error) return { error }

  if (family!.status === 'archived') {
    return { error: await actionError("alreadyArchived") }
  }

  const db = getDb()

  // Block if other active members exist
  const { count } = await db
    .from('family_members')
    .select('*', { count: 'exact', head: true })
    .eq('family_id', family!.id)
    .neq('user_id', user!.id)
    .execute();

  if ((count ?? 0) > 0) {
    return { error: await actionError("removeAccountsFirst") }
  }

  const { error: dbError } = await db
    .from('families')
    .update({ status: 'archived', archived_at: new Date().toISOString() })
    .eq('id', family!.id)
    .execute();

  if (dbError) return { error: dbError }

  revalidatePath('/families')
  revalidatePath(`/f/${slug}/dashboard`)
  return {}
}

export async function requestDeleteFamily(
  slug: string,
  confirmName: string
): Promise<{ error?: string }> {
  const { error: authError, family } = await assertOwner(slug)
  if (authError) return { error: authError as string }

  if (family!.status !== 'archived') {
    return { error: await actionError("archiveFirst") }
  }
  if (confirmName.trim() !== family!.name.trim()) {
    return { error: await actionError("nameMismatch") }
  }

  const db = getDb()
  const { error: dbError } = await db
    .from('families')
    .update({ status: 'deleted', deleted_at: new Date().toISOString() })
    .eq('id', family!.id)
    .execute();

  if (dbError) return { error: dbError }

  revalidatePath('/families')
  return {}
}

export async function restoreFamily(slug: string): Promise<{ error?: string }> {
  const { error, family } = await assertOwner(slug)
  if (error) return { error: error as string }

  if (family!.status !== 'archived') {
    return { error: await actionError("notArchived") }
  }

  const db = getDb()
  const { error: dbError } = await db
    .from('families')
    .update({ status: 'active', archived_at: null })
    .eq('id', family!.id)
    .execute();

  if (dbError) return { error: dbError }

  revalidatePath('/families')
  revalidatePath(`/f/${slug}/dashboard`)
  return {}
}
