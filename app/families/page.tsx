import { getUserFamilies } from '@/utils/familyAuth'
import { getUser } from '@/utils/auth/queries'
import { FamilyWithRole, FamilyMemberRole } from '@/types'
import {PlusCircle, UsersThree, Crown} from "@phosphor-icons/react/ssr"
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import PublicHeader from '@/components/PublicHeader'
import config from '@/app/config'

const ROLE_COLORS: Record<FamilyMemberRole, string> = {
  owner: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  admin: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  editor: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  member: 'bg-stone-100 text-stone-600 dark:bg-stone-700 dark:text-stone-300',
}

function FamilyCard({ family, roleLabel }: { family: FamilyWithRole; roleLabel: string }) {
  return (
    <Link
      href={`/f/${family.slug}/dashboard`}
      className="flex flex-col h-full bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-5 hover:border-amber-400 hover:shadow-md transition-all group"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-stone-800 dark:text-stone-100 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors line-clamp-2">
          {family.name}
        </h3>
        <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${ROLE_COLORS[family.my_role]}`}>
          {roleLabel}
        </span>
      </div>
      {family.description && (
        <p className="text-sm text-stone-500 dark:text-stone-400 line-clamp-2 mb-3">
          {family.description}
        </p>
      )}
      <div className="flex items-center gap-1 text-xs text-stone-400 mt-auto">
        <UsersThree weight="duotone" size={12} />
        <span className="font-mono text-stone-400">/f/{family.slug}</span>
      </div>
    </Link>
  )
}

export default async function MyFamiliesPage() {
  const t = await getTranslations('families')
  const roleLabels: Record<FamilyMemberRole, string> = {
    owner: t('roleOwner'),
    admin: t('roleAdmin'),
    editor: t('roleEditor'),
    member: t('roleMember'),
  }
  const user = await getUser()
  if (!user) redirect('/login')

  const families = await getUserFamilies(user.id)

  if (families.length === 0) {
    redirect('/families/new')
  }

  const myFamilies = families.filter(f => f.my_role === 'owner' || f.my_role === 'admin')
  const joinedFamilies = families.filter(f => f.my_role === 'editor' || f.my_role === 'member')

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900">
      <PublicHeader siteName={config.siteName} />
      <main className="p-6 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
              {t('myFamilies')}
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">
              {t('participatingCount', { count: families.length })}
            </p>
          </div>
          <Link
            href="/families/new"
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <PlusCircle weight="duotone" size={16} />
            {t('createNew')}
          </Link>
        </div>

        {myFamilies.length > 0 && (
          <section className="mb-8">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-4">
              <Crown weight="duotone" size={12} /> {t('managedFamilies')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myFamilies.map(f => <FamilyCard key={f.id} family={f} roleLabel={roleLabels[f.my_role]} />)}
            </div>
          </section>
        )}

        {joinedFamilies.length > 0 && (
          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold text-stone-400 uppercase tracking-wider mb-4">
              <UsersThree weight="duotone" size={12} /> {t('joinedFamilies')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {joinedFamilies.map(f => <FamilyCard key={f.id} family={f} roleLabel={roleLabels[f.my_role]} />)}
            </div>
          </section>
        )}
      </div>
    </main>
    </div>
  )
}
