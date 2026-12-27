import React from 'react';
import Link from 'next/link';
import { CalendarDots, StarFour, Compass, Users } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

export async function QuickToolsPanel() {
  const t = await getTranslations('dashboardFamily.quickTools');

  const tools = [
    { href: '/dashboard/calendar', icon: CalendarDots, label: t('lunar'), color: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/30' },
    { href: '/dashboard/tuvi', icon: StarFour, label: t('tuvi'), color: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/30' },
    { href: '/dashboard/fengshui', icon: Compass, label: t('fengshui'), color: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/30' },
    { href: '/dashboard/kinship', icon: Users, label: t('kinship'), color: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/30' },
  ];

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5">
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
              className={`fade-in stagger-${idx + 1} flex items-center gap-3 p-3 rounded-xl border border-stone-100 dark:border-stone-700/60 hover:border-teal-400 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group`}
            >
              <div className={`p-2 rounded-lg shrink-0 ${tool.color} group-hover:scale-110 transition-transform duration-200`}>
                <IconComponent weight="duotone" size={20} />
              </div>
              <span className="text-sm font-medium text-stone-800 dark:text-stone-200 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors duration-200">
                {tool.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}