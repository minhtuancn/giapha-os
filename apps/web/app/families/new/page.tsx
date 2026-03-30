// apps/web/app/families/new/page.tsx
import { getUser } from '@/utils/supabase/queries'
import { redirect } from 'next/navigation'
import WizardClient from './WizardClient'

export default async function NewFamilyPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  // Pass user display info to suggest a family name in step 1
  const meta = (user as { user_metadata?: { full_name?: string } }).user_metadata
  const userName = meta?.full_name ?? user.email?.split('@')[0] ?? ''

  return <WizardClient userName={userName} />
}
