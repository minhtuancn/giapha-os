import GioHoangDao from '@/components/calendar/GioHoangDao'
import NgayTotCalendar from '@/components/calendar/NgayTotCalendar'
import TuoiHopPanel from '@/components/calendar/TuoiHopPanel'
import NguHanhPanel from '@/components/calendar/NguHanhPanel'
import { getTranslations } from 'next-intl/server'

export default async function CalendarPage() {
  const t = await getTranslations('calendarTools')

  return (
    <div className="max-w-5xl mx-auto py-6 space-y-8">
      <h1 className="text-2xl font-bold">{t('title')}</h1>

      <section>
        <h2 className="text-lg font-semibold mb-3">🕐 {t('auspiciousHoursSection')}</h2>
        <GioHoangDao />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">📅 {t('dayAssessmentSection')}</h2>
        <NgayTotCalendar />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">🤝 {t('zodiacCompatibilitySection')}</h2>
        <TuoiHopPanel />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">🌿 {t('fiveElementsSection')}</h2>
        <NguHanhPanel />
      </section>
    </div>
  )
}
