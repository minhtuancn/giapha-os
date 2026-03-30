import { redirect } from 'next/navigation'
import { getUser } from '@/utils/supabase/queries'
import { getFamilyBySlug } from '@/utils/familyAuth'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params
  const user = await getUser()
  if (!user) redirect('/login')

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  // Scaffold: render family name until Plan 2 builds the full dashboard UI
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">{family.name}</h1>
      <p className="text-stone-500 mt-2">Dashboard — Plan 2 sẽ render nội dung đầy đủ tại đây.</p>
    </main>
  )
}
