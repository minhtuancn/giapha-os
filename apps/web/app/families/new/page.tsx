// apps/web/app/families/new/page.tsx
import { getUser } from '@/utils/supabase/queries'
import { redirect } from 'next/navigation'
import WizardClient from './WizardClient'

export default async function NewFamilyPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  // Pass user display info to suggest a family name in step 1
  const u = user as { user_metadata?: { full_name?: string }; email?: string }
  const userName = (u.user_metadata?.full_name as string | undefined)
    ?? u.email?.split('@')[0]
    ?? ''

  return <WizardClient userName={userName} />
}
