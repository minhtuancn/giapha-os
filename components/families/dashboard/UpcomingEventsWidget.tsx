import React from 'react';
import { Cake, FlowerTulip, CalendarDots, ArrowRight } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';

interface EventItem {
  id: string;
  personId?: string | null;
  name: string;
  dateStr: string;
  type: 'birthday' | 'death_anniversary' | 'custom_event' | 'grave_maintenance';
  daysUntil: number;
}

interface UpcomingEventsWidgetProps {
  slug: string;
  events: EventItem[];
}

export async function UpcomingEventsWidget({ slug, events }: UpcomingEventsWidgetProps) {
  const t = await getTranslations('dashboardFamily.upcomingEvents');

  const getEventBadge = (days: number) => {
    if (days === 0) return <span className="text-xs font-semibold px-2 py-0.5 bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 rounded-full">{t('today')}</span>;
    if (days === 1) return <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 rounded-full">{t('tomorrow')}</span>;
    return <span className="text-xs font-medium text-stone-500 dark:text-stone-400">{t('daysLeft', { days })}</span>;
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'birthday':
        return <Cake weight="duotone" size={20} className="text-amber-600 dark:text-amber-400" />;
      case 'death_anniversary':
        return <FlowerTulip weight="duotone" size={20} className="text-purple-600 dark:text-purple-400" />;
      case 'grave_maintenance':
        return <FlowerTulip weight="duotone" size={20} className="text-rose-600 dark:text-rose-400" />;
      default:
        return <CalendarDots weight="duotone" size={20} className="text-emerald-600 dark:text-emerald-400" />;
    }
  };

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
            {t('title')}
          </h3>
          <Link
            href={`/f/${slug}/events`}
            className="text-xs text-teal-700 hover:text-teal-800 dark:text-teal-300 flex items-center gap-1 font-medium hover:translate-x-0.5 transition-transform duration-200 dark:hover:text-teal-300"
          >
            {t('viewAll')} <ArrowRight weight="bold" size={12} />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="text-center py-8 text-stone-400 dark:text-stone-500 text-xs">
            {t('empty')}
          </div>
        ) : (
          <div className="space-y-3">
            {events.map((ev, idx) => (
              <Link
                key={ev.id}
                href={ev.personId ? `/dashboard/members/${ev.personId}` : `/f/${slug}/events`}
                className={`fade-in stagger-${idx + 1} flex items-center justify-between p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-700/50 hover:border-teal-300 dark:hover:border-teal-600 hover:shadow-sm transition-all duration-200`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-white dark:bg-stone-700 rounded-lg shadow-2xs shrink-0 group-hover:scale-110 transition-transform">
                    {getEventIcon(ev.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-stone-800 dark:text-stone-100 text-sm truncate">
                      {ev.name}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {ev.dateStr}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 ml-2">
                  {getEventBadge(ev.daysUntil)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}