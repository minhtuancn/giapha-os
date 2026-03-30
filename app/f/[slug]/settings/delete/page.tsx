// apps/web/app/f/[slug]/settings/delete/page.tsx
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import { getUser } from '@/utils/supabase/queries'
import { redirect } from 'next/navigation'
import DeletePageClient from './DeletePageClient'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function DeletePage({ params }: Props) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership || membership.role !== 'owner') redirect(`/f/${slug}/dashboard`)

  return <DeletePageClient slug={slug} familyName={family.name} familyStatus={family.status} />
}
