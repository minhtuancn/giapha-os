import MonthlyLunarCalendar from '@/components/calendar/MonthlyLunarCalendar'
import GioHoangDao from '@/components/calendar/GioHoangDao'
import NgayTotCalendar from '@/components/calendar/NgayTotCalendar'
import TuoiHopPanel from '@/components/calendar/TuoiHopPanel'
import NguHanhPanel from '@/components/calendar/NguHanhPanel'
import ToolPageHeader from '@/components/tools/ToolPageHeader'
import ToolCard from '@/components/tools/ToolCard'
import { getTranslations } from 'next-intl/server'
import { ClockClockwise, CalendarCheck, HandsPraying, Leaf, CalendarBlank } from '@phosphor-icons/react/ssr'

export default async function CalendarPage() {
  const t = await getTranslations('calendarTools')

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <ToolPageHeader
        title={t('title')}
        subtitle={t('description')}
      />

      <ToolCard
        icon={<CalendarBlank weight="duotone" className="size-5" />}
        title={t('monthlyCalendar')}
        desc={t('monthlyCalendarDesc')}
      >
        <MonthlyLunarCalendar />
      </ToolCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ToolCard
          icon={<ClockClockwise weight="duotone" className="size-5" />}
          title={t('auspiciousHoursSection')}
          desc={t('auspiciousHoursDesc')}
        >
          <GioHoangDao />
        </ToolCard>

        <ToolCard
          icon={<CalendarCheck weight="duotone" className="size-5" />}
          title={t('dayAssessmentSection')}
          desc={t('dayAssessmentDesc')}
        >
          <NgayTotCalendar />
        </ToolCard>

        <ToolCard
          icon={<HandsPraying weight="duotone" className="size-5" />}
          title={t('zodiacCompatibilitySection')}
          desc={t('zodiacCompatibilityDesc')}
        >
          <TuoiHopPanel />
        </ToolCard>

        <ToolCard
          icon={<Leaf weight="duotone" className="size-5" />}
          title={t('fiveElementsSection')}
          desc={t('fiveElementsDesc')}
          className="lg:col-span-2"
        >
          <NguHanhPanel />
        </ToolCard>
      </div>
    </div>
  );
}
