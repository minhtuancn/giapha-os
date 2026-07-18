import LaBanSVG from '@/components/fengshui/LaBanSVG'
import BatTrachPanel from '@/components/fengshui/BatTrachPanel'
import HuongMoInfo from '@/components/fengshui/HuongMoInfo'
import { getTranslations } from 'next-intl/server'

export default async function FengshuiPage() {
  const t = await getTranslations('fengShui')

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-8">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-lg font-semibold mb-4">🧭 {t('compassSection')}</h2>
          <div className="bg-white rounded-2xl shadow-lg p-6 border border-amber-100">
            <LaBanSVG />
          </div>
        </div>
        <div className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold mb-4">🏠 {t('eightMansionsSection')}</h2>
            <div className="bg-white rounded-2xl shadow-lg p-6 border border-amber-100">
              <BatTrachPanel />
            </div>
          </div>
          <div>
            <h2 className="text-lg font-semibold mb-4">⚰️ {t('graveDirectionSection')}</h2>
            <HuongMoInfo />
          </div>
        </div>
      </section>
    </div>
  )
}
