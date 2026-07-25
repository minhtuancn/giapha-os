import { getDb } from "@/lib/db";
// apps/web/app/f/[slug]/dashboard/page.tsx
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import { getUser } from '@/utils/auth/queries'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { ElementType } from 'react'
import {
  UsersThree,
  GitMerge,
  CalendarDots,
  MapTrifold,
  Gear,
  ArrowRight,
  Crown,
  Shield,
  Pencil,
  UserCheck,
} from "@phosphor-icons/react/ssr"
import { getTranslations } from "next-intl/server";

import { FamilyMemberRole } from '@/types'

const ROLE_ICONS: Record<FamilyMemberRole, ElementType> = {
  owner: Crown,
  admin: Shield,
  editor: Pencil,
  member: UserCheck,
}

interface Props {
  params: Promise<{ slug: string }>
}

export default async function FamilyDashboardPage({ params }: Props) {
  const { slug } = await params
  const user = await getUser();
  if (!user) redirect('/login');

  const [tNav, tFam] = await Promise.all([
    getTranslations("nav"),
    getTranslations("families"),
  ]);

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership) redirect('/families')

  // Get member count for this family
  const db = getDb()
  const { count: memberCount } = await db
    .from('family_members')
    .select('*', { count: 'exact', head: true })
    .eq('family_id', family.id)
    .execute()

  const RoleIcon = ROLE_ICONS[membership.role]

  const roleLabels: Record<FamilyMemberRole, string> = {
    owner: tFam("roleOwner"),
    admin: tFam("roleAdmin"),
    editor: tFam("roleEditor"),
    member: tFam("roleMember"),
  }

  const navItems = [
    { href: `/f/${slug}/members`, icon: UsersThree, label: tNav("members"), desc: tNav("membersDesc") },
    { href: `/f/${slug}/tree`, icon: GitMerge, label: tNav("tree"), desc: tNav("treeDesc") },
    { href: `/f/${slug}/events`, icon: CalendarDots, label: tNav("events"), desc: tNav("eventsDesc") },
    { href: `/f/${slug}/map`, icon: MapTrifold, label: tNav("map"), desc: tNav("mapDesc") },
    { href: `/f/${slug}/settings`, icon: Gear, label: tNav("settings"), desc: tNav("settingsDesc") },
  ]

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Family header */}
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-6 mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
                {family.name}
              </h1>
              {family.description && (
                <p className="text-stone-500 dark:text-stone-400 mt-1 text-sm">{family.description}</p>
              )}
              <div className="flex items-center gap-3 mt-3">
                <span className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 dark:bg-stone-700 px-2.5 py-1 rounded-full">
                  <RoleIcon size={11} />
                  {roleLabels[membership.role]}
                </span>
                <span className="flex items-center gap-1 text-xs text-stone-400">
                  <UsersThree weight="duotone" size={11} />
                  {memberCount ?? 0} thành viên
                </span>
              </div>
            </div>
            <Link
              href="/families"
              className="text-xs text-stone-400 hover:text-amber-600 transition-colors shrink-0"
            >
              ← Danh sách gia phả
            </Link>
          </div>
        </div>

        {/* Navigation grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {navItems.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-start gap-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 hover:border-amber-400 hover:shadow-md transition-all group"
            >
              <div className="p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg group-hover:bg-amber-100 dark:group-hover:bg-amber-900/40 transition-colors">
                <item.icon size={18} className="text-amber-600 dark:text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-stone-800 dark:text-stone-100 text-sm flex items-center gap-1">
                  {item.label}
                  <ArrowRight weight="duotone" size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="text-xs text-stone-500 mt-0.5 line-clamp-2">{item.desc}</div>
              </div>
            </Link>
          ))}

          {/* Archive/Delete — owner only */}
          {membership.role === 'owner' && (
            <Link
              href={`/f/${slug}/settings/delete`}
              className="flex items-start gap-3 bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 hover:border-red-300 hover:shadow-md transition-all group"
            >
              <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <Gear weight="duotone" size={18} className="text-red-400" />
              </div>
              <div>
                <div className="font-medium text-stone-700 dark:text-stone-300 text-sm">Quản lý gia phả</div>
                <div className="text-xs text-stone-400 mt-0.5">Archive, xóa, chuyển quyền sở hữu</div>
              </div>
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}
