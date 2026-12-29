import Link from 'next/link';
import { UserPlus, Clock } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface ActivityItem {
  id: string;
  fullName: string;
  updatedAt: string;
}

interface RecentActivitiesWidgetProps {
  activities: ActivityItem[];
}

export async function RecentActivitiesWidget({ activities }: RecentActivitiesWidgetProps) {
  const t = await getTranslations('dashboardFamily.recentActivity');

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Clock weight="duotone" size={18} className="text-stone-500 dark:text-stone-400" />
        <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
          {t('title')}
        </h3>
      </div>

      {activities.length === 0 ? (
        <div className="text-center py-6 text-stone-500 dark:text-stone-500 text-xs">
          {t('empty')}
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map((act, idx) => (
            <Link
              key={act.id}
              href={`/dashboard/members/${act.id}`}
              className={`fade-in stagger-${idx + 1} flex items-center gap-3 p-2.5 rounded-lg hover:bg-stone-50 dark:hover:bg-stone-700/40 transition-all duration-200 hover:translate-x-0.5`}
            >
              <div className="p-2 bg-teal-50 dark:bg-teal-900/20 rounded-full text-teal-600 dark:text-teal-400 shrink-0">
                <UserPlus weight="duotone" size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                  {act.fullName}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  {new Date(act.updatedAt).toLocaleDateString('vi-VN')}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}