import { getDb } from "@/lib/db";
// apps/web/app/families/community/page.tsx
import { getUser } from '@/utils/auth/queries'
import Link from 'next/link'
import {UsersThree, Eye} from "@phosphor-icons/react/ssr"
import CloneFamilyButton from './CloneFamilyButton'
import { getTranslations } from 'next-intl/server'

type TemplateFamilyRow = {
  id: string
  name: string
  slug: string
  description: string | null
  created_at: string
  memberCount: number
}

async function getTemplateFamilies(): Promise<TemplateFamilyRow[]> {
  const db = getDb()

  const { data: families } = await db
    .from('families')
    .select('id, name, slug, description, created_at')
    .eq('is_template', true)
    .eq('status', 'active')
    .order('name')
    .execute()

  if (!families || families.length === 0) return []

  const familyIds = families.map((f: any) => f.id)
  const { data: memberRows } = await db
    .from('family_members')
    .select('family_id')
    .in('family_id', familyIds)
    .execute()

  const memberCounts = (memberRows ?? []).reduce<Record<string, number>>((acc: any, row: any) => {
    acc[row.family_id] = (acc[row.family_id] ?? 0) + 1
    return acc
  }, {})

  return families.map((f: any) => ({ ...f, memberCount: memberCounts[f.id] ?? 0 }))
}

export default async function CommunityPage() {
  const t = await getTranslations('community')
  const [families, user] = await Promise.all([getTemplateFamilies(), getUser()])

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-6 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
              {t('title')}
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">
              {t('description')}
            </p>
          </div>
          <Link
            href="/families"
            className="text-xs text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors shrink-0 dark:hover:text-teal-400"
          >
            {t('backToMyFamilies')}
          </Link>
        </div>

        {families.length === 0 ? (
          <div className="text-center py-20 text-stone-500 dark:text-stone-500">
            <p className="text-lg">{t('empty')}</p>
            <p className="text-sm mt-1">{t('emptyDescription')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {families.map(family => (
              <div
                key={family.id}
                className="flex flex-col bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5"
              >
                <h3 className="font-semibold text-stone-800 dark:text-stone-100 mb-1 line-clamp-2">
                  {family.name}
                </h3>
                {family.description && (
                  <p className="text-sm text-stone-500 dark:text-stone-400 line-clamp-2 mb-3">
                    {family.description}
                  </p>
                )}
                <div className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400 mt-auto mb-4">
                  <UsersThree weight="duotone" size={12} aria-hidden="true" />
                  <span>{t('members', { count: family.memberCount })}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href={`/public/${family.slug}/tree`}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 dark:hover:bg-stone-600 rounded-lg transition-colors"
                  >
                    <Eye weight="duotone" size={12} aria-hidden="true" /> {t('view')}
                  </Link>
                  {user ? (
                    <CloneFamilyButton slug={family.slug} />
                  ) : (
                    <Link
                      href="/login"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-teal-100 dark:hover:bg-teal-900/40 rounded-lg transition-colors"
                    >
                      {t('loginToClone')}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
