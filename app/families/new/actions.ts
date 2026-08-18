"use server"
import { getDb } from "@/lib/db";
// apps/web/app/families/new/actions.ts

import { getUser } from '@/utils/auth/queries'
import { getUserFamilies, getFamilyLimit, checkFamilyLimit } from '@/utils/familyAuth'
import { slugify } from './wizardHelpers'
import {} from '@/lib/db'
import { revalidatePath } from 'next/cache'

export interface CreateFamilyInput {
  name: string
  slug: string
  description?: string
  /** Clan ancestor death anniversary (giỗ tổ) — lunar month/day. Defaults to 12th of 1st lunar month (12 Tết). */
  gioToLunarMonth?: number
  gioToLunarDay?: number
  gioToName?: string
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
): Promise<{ error?: string; slug?: string }> {
  const user = await getUser()
  if (!user) return { error: 'Chưa đăng nhập' }

  const trimmedName = input.name.trim()
  if (trimmedName.length < 3) return { error: 'Tên gia phả phải có ít nhất 3 ký tự' }
  if (trimmedName.length > 120) return { error: 'Tên gia phả quá dài' }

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
    return { error: `Bạn đã đạt giới hạn ${limit} gia phả cho gói ${plan}` }
  }

  // Validate slug uniqueness
  const finalSlug = input.slug || slugify(input.name)
  if (!finalSlug) return { error: 'Không thể tạo slug từ tên gia phả' }

  const { data: existingSlug } = await db.from('families').select('id').eq('slug', finalSlug).maybeSingle()
  const slugFree = existingSlug === null
  if (!slugFree) return { error: 'Địa chỉ URL này đã được sử dụng, vui lòng chọn tên khác' }

  // Giỗ tổ (clan ancestor day) — default 12th of 1st lunar month (12 Tết)
  const gioToMonth = input.gioToLunarMonth ?? 1
  const gioToDay = input.gioToLunarDay ?? 12
  const gioToName = (input.gioToName?.trim() || 'Giỗ tổ dòng họ')

  // Create the family record
  const { data: family, error: familyError } = await db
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
    .select('id, slug')
    .single()

  if (familyError || !family) {
    return { error: familyError ?? 'Lỗi tạo gia phả' }
  }

  // Add creator as owner (service role bypasses RLS chicken-and-egg)
  const { error: memberError } = await db.from('family_members').insert({
    family_id: family.id,
    user_id: user.id,
    role: 'owner',
  }).execute()

  if (memberError) {
    // Rollback family if membership insert fails
    await db.from('families').delete().eq('id', family.id).execute()
    return { error: 'Lỗi thiết lập quyền sở hữu' }
  }

  revalidatePath('/families')
  return { slug: family.slug }
}
