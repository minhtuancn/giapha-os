// app/admin/kinship-terms/page.tsx
import { getIsAdmin } from '@/utils/supabase/queries'
import { createServiceRoleClient } from '@/utils/supabase/api'
import { redirect } from 'next/navigation'
import { Languages } from 'lucide-react'
import KinshipTermsClient from './KinshipTermsClient'
import type { KinshipRegion } from '@/types'
import type { KinshipTermRow } from './KinshipTermsClient'

async function fetchTermsForRegion(region: KinshipRegion): Promise<KinshipTermRow[]> {
  const supabase = createServiceRoleClient()
  const { data } = await supabase
    .from('kinship_terms')
    .select('term_key, male_term, female_term, description')
    .eq('region', region)
    .order('term_key')
  return (data ?? []) as KinshipTermRow[]
}

export default async function KinshipTermsPage() {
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
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50">
          <Languages className="size-5 text-teal-600" />
        </div>
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">
            Danh xưng quan hệ
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            Cấu hình từ xưng hô theo vùng miền (Bắc / Trung / Nam)
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6">
        <KinshipTermsClient
          initialTermsByRegion={initialTermsByRegion}
          defaultTerms={defaultTerms}
        />
      </div>
    </div>
  )
}
