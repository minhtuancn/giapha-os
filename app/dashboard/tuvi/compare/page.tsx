import TuViCompare from '@/components/tuvi/TuViCompare'
import { getActiveFamilyDb } from '@/utils/auth/family-access'
import { getTranslations } from 'next-intl/server'

export default async function TuViComparePage() {
  const t = await getTranslations('tuVi')
  const { data: members } = await (await getActiveFamilyDb())
    .from('persons')
    .select('id, full_name, birth_year')
    .not('birth_year', 'is', null)
    .order('full_name')
    .execute()

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t('compareTitle')}</h1>
      <TuViCompare members={members ?? []} />
    </div>
  )
}
