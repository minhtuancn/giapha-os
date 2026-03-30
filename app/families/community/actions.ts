// apps/web/app/families/community/actions.ts
'use server'

import { getUser } from '@/utils/supabase/queries'
import { getUserFamilies, getFamilyLimit, checkFamilyLimit } from '@/utils/familyAuth'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { revalidatePath } from 'next/cache'
import { generateCloneSlug } from './cloneHelpers'

export async function cloneFamily(
  templateSlug: string
): Promise<{ error?: string; slug?: string }> {
  const user = await getUser()
  if (!user) return { error: 'Chưa đăng nhập' }

  const db = createServiceRoleClient()

  // Verify template exists and is active
  const { data: template } = await db
    .from('families')
    .select('id, name, slug, description, status, is_template')
    .eq('slug', templateSlug)
    .eq('is_template', true)
    .eq('status', 'active')
    .maybeSingle()

  if (!template) return { error: 'Không tìm thấy gia phả mẫu' }

  // Check family creation limit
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

  // Generate unique slug (retry up to 3 times on collision)
  let finalSlug = generateCloneSlug(template.slug)
  let slugFree = false
  for (let i = 0; i < 3; i++) {
    const { data: taken } = await db.from('families').select('id').eq('slug', finalSlug).maybeSingle()
    if (!taken) { slugFree = true; break }
    finalSlug = generateCloneSlug(template.slug)
  }
  if (!slugFree) return { error: 'Không thể tạo slug duy nhất, vui lòng thử lại' }

  // Create clone
  const { data: family, error: familyError } = await db
    .from('families')
    .insert({
      name: template.name,
      slug: finalSlug,
      description: template.description,
      created_by: user.id,
      is_public: false,
      is_template: false,
      cloned_from: template.id,
      status: 'active',
    })
    .select('id, slug')
    .single()

  if (familyError || !family) {
    return { error: familyError?.message ?? 'Lỗi tạo gia phả' }
  }

  // Add creator as owner (service role bypasses RLS)
  const { error: memberError } = await db.from('family_members').insert({
    family_id: family.id,
    user_id: user.id,
    role: 'owner',
  })

  if (memberError) {
    await db.from('families').delete().eq('id', family.id)
    return { error: 'Lỗi thiết lập quyền sở hữu' }
  }

  revalidatePath('/families')
  return { slug: family.slug }
}
