// apps/web/app/f/[slug]/dashboard/page.tsx
import { getFamilyBySlug, getFamilyMembership } from '@/utils/familyAuth'
import { getUser } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import type { ElementType } from 'react'
import {
  Users, GitMerge, CalendarDays, Map, Settings,
  ArrowRight, Crown, Shield, Pencil, UserCheck
} from 'lucide-react'

import { FamilyMemberRole } from '@/types'

const ROLE_LABELS: Record<FamilyMemberRole, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị viên',
  editor: 'Biên tập viên',
  member: 'Thành viên',
}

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
  const user = await getUser()
  if (!user) redirect('/login')

  const family = await getFamilyBySlug(slug)
  if (!family) redirect('/families')

  const membership = await getFamilyMembership(user.id, family.id)
  if (!membership) redirect('/families')

  // Get member count for this family
  const db = createServiceRoleClient()
  const { count: memberCount } = await db
    .from('family_members')
    .select('*', { count: 'exact', head: true })
    .eq('family_id', family.id)

  const RoleIcon = ROLE_ICONS[membership.role]

  const navItems = [
    { href: `/f/${slug}/dashboard/members`, icon: Users, label: 'Thành viên', desc: 'Quản lý nhân vật trong gia phả' },
    { href: `/f/${slug}/dashboard/lineage`, icon: GitMerge, label: 'Cây gia phả', desc: 'Xem cây phả hệ đa thế hệ' },
    { href: `/f/${slug}/dashboard/events`, icon: CalendarDays, label: 'Sự kiện', desc: 'Sinh nhật, ngày giỗ, lễ kỷ niệm' },
    { href: `/f/${slug}/dashboard/map`, icon: Map, label: 'Bản đồ mộ phần', desc: 'Vị trí GPS các ngôi mộ' },
    { href: `/f/${slug}/dashboard/settings`, icon: Settings, label: 'Cài đặt', desc: 'Bot, thông báo, quyền truy cập' },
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
                  {ROLE_LABELS[membership.role]}
                </span>
                <span className="flex items-center gap-1 text-xs text-stone-400">
                  <Users size={11} />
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
                  <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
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
                <Settings size={18} className="text-red-400" />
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
