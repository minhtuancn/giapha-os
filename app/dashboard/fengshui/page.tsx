import LaBanSVG from '@/components/fengshui/LaBanSVG'
import BatTrachPanel from '@/components/fengshui/BatTrachPanel'
import HuongMoInfo from '@/components/fengshui/HuongMoInfo'
import ToolPageHeader from '@/components/tools/ToolPageHeader'
import ToolCard from '@/components/tools/ToolCard'
import { getTranslations } from 'next-intl/server'
import { Compass, MapTrifold, Bank, Sun } from '@phosphor-icons/react/ssr'

export default async function FengshuiPage() {
  const t = await getTranslations('fengShui')

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <ToolPageHeader
        title={t('title')}
        subtitle={t('description')}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolCard
          icon={<Compass weight="duotone" className="size-5" />}
          title={t('compassSection')}
          desc={t('compassDesc')}
        >
          <LaBanSVG />
        </ToolCard>

        <ToolCard
          icon={<MapTrifold weight="duotone" className="size-5" />}
          title={t('eightMansionsSection')}
          desc={t('eightMansionsDesc')}
        >
          <BatTrachPanel />
        </ToolCard>

        <ToolCard
          icon={<Bank weight="duotone" className="size-5" />}
          title={t('graveDirectionSection')}
          desc={t('graveDirectionDesc')}
        >
          <HuongMoInfo />
        </ToolCard>

        <ToolCard
          icon={<Sun weight="duotone" className="size-5" />}
          title={t('sunSection')}
          desc={t('sunDesc')}
        >
          <div className="space-y-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            <p>{t('sunDesc1')}</p>
            <p>{t('sunDesc2')}</p>
          </div>
        </ToolCard>
      </div>
    </div>
  );
}
