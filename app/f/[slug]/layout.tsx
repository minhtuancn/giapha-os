import { redirect } from 'next/navigation'
import { UserProvider } from '@/components/UserProvider'
import { getFamilyPermissions } from '@/utils/auth/family-access'
import { getProfile, getUser } from '@/utils/auth/queries'
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import React from 'react'

interface Props {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}

export default async function FamilyLayout({ children, params }: Props) {
  const { slug } = await params

  // 1. Auth check
  const user = await getUser()
  if (!user) {
    redirect('/login')
  }

  // 2. Family exists and is active
  const family = await getFamilyBySlug(slug)
  if (!family) {
    redirect('/families')
  }

  // 3. User is a member of this family
  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership) {
    redirect('/families')
  }

  return (
    <UserProvider
      user={user}
      profile={await getProfile(user.id)}
      family={await getFamilyPermissions(family.id)}
    >
      {children}
    </UserProvider>
  )
}
