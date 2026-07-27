import React from 'react';
import Link from 'next/link';
import { CalendarDots, StarFour, Compass, ClockAfternoon } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

export async function QuickToolsPanel() {
  const t = await getTranslations('dashboardFamily.quickTools');

  const tools = [
    { href: '/dashboard/calendar', icon: CalendarDots, label: t('lunar'), color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' },
    { href: '/dashboard/tuvi', icon: StarFour, label: t('tuvi'), color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
    { href: '/dashboard/fengshui', icon: Compass, label: t('fengshui'), color: 'text-teal-600 bg-teal-50 dark:bg-teal-900/20' },
    { href: '/dashboard/calendar', icon: ClockAfternoon, label: t('goodDay'), color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
  ];

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 mb-6">
      <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300 mb-3.5">
        {t('title')}
      </h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {tools.map((tool, idx) => {
          const IconComponent = tool.icon;
          return (
            <Link
              key={idx}
              href={tool.href}
              className={`fade-in stagger-${idx + 1} flex items-center gap-3 p-3 rounded-xl border border-stone-100 dark:border-stone-700/60 hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group`}
            >
              <div className={`p-2 rounded-lg shrink-0 ${tool.color} group-hover:scale-110 transition-transform duration-200`}>
                <IconComponent weight="duotone" size={20} />
              </div>
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors duration-200">
                {tool.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}