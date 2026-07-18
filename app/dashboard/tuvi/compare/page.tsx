import TuViCompare from '@/components/tuvi/TuViCompare'
import { getTranslations } from 'next-intl/server'

export default async function TuViComparePage() {
  const t = await getTranslations('tuVi')

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t('compareTitle')}</h1>
      <TuViCompare />
    </div>
  )
}
