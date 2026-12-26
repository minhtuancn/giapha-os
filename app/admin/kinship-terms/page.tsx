import { getDb } from "@/lib/db";
// app/admin/kinship-terms/page.tsx
import { getIsAdmin } from '@/utils/auth/queries'
import { redirect } from 'next/navigation'
import {Translate} from "@phosphor-icons/react/ssr"
import KinshipTermsClient from './KinshipTermsClient'
import type { KinshipRegion } from '@/types'
import type { KinshipTermRow } from './KinshipTermsClient'
import { getTranslations } from 'next-intl/server'

async function fetchTermsForRegion(region: KinshipRegion): Promise<KinshipTermRow[]> {
  const db = getDb()
  const { data } = await db
    .from('kinship_terms')
    .select('term_key, male_term, female_term, description')
    .eq('region', region)
    .order('term_key')
    .execute()
  return (data ?? []) as KinshipTermRow[]
}

export default async function KinshipTermsPage() {
  const t = await getTranslations('admin')
  const isAdmin = await getIsAdmin()
  if (!isAdmin) redirect('/dashboard')

  const [bacTerms, trungTerms, namTerms, defaultTerms] = await Promise.all([
    fetchTermsForRegion('bac'),
    fetchTermsForRegion('trung'),
    fetchTermsForRegion('nam'),
    fetchTermsForRegion('default'),
  ])

  const initialTermsByRegion: Record<KinshipRegion, KinshipTermRow[]> = {
    bac: bacTerms,
    trung: trungTerms,
    nam: namTerms,
    default: defaultTerms,
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-900/30">
          <Translate weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
        </div>
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            {t('kinshipTerms.title')}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t('kinshipTerms.description')}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6 dark:border-stone-700 dark:bg-stone-800">
        <KinshipTermsClient
          initialTermsByRegion={initialTermsByRegion}
          defaultTerms={defaultTerms}
        />
      </div>
    </div>
  )
}
