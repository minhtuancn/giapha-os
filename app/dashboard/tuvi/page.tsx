import { getProfile } from '@/utils/auth/queries'
import TuViChart from '@/components/tuvi/TuViChart'
import { getTranslations } from 'next-intl/server'

export default async function TuViPage() {
  const profile = await getProfile()
  const t = await getTranslations('tuVi')

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <TuViChart memberId={profile?.linked_person_id ?? undefined} />
    </div>
  )
}
