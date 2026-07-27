import React from 'react';
import { UsersThree, GitMerge, GenderIntersex, FlowerTulip } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface FamilyStatsRowProps {
  totalMembers: number;
  generationsCount: number;
  maleCount: number;
  femaleCount: number;
  deceasedCount: number;
}

export async function FamilyStatsRow({
  totalMembers,
  generationsCount,
  maleCount,
  femaleCount,
  deceasedCount,
}: FamilyStatsRowProps) {
  const t = await getTranslations('dashboardFamily.stats');

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
      {/* Total Members */}
      <div className="fade-in stagger-1 hover-lift bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-amber-600 dark:text-amber-400 shrink-0">
          <UsersThree weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {totalMembers}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('totalMembers')}</div>
        </div>
      </div>

      {/* Generations */}
      <div className="fade-in stagger-2 hover-lift bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-teal-50 dark:bg-teal-900/20 rounded-lg text-teal-600 dark:text-teal-400 shrink-0">
          <GitMerge weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {generationsCount}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('generations')}</div>
        </div>
      </div>

      {/* Gender Ratio */}
      <div className="fade-in stagger-3 hover-lift bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 shrink-0">
          <GenderIntersex weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100 flex items-center gap-1">
            <span className="text-blue-600 dark:text-blue-400">{maleCount}</span>
            <span className="text-stone-300 dark:text-stone-600">/</span>
            <span className="text-rose-500 dark:text-rose-400">{femaleCount}</span>
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('genderRatio')}</div>
        </div>
      </div>

      {/* Deceased Count */}
      <div className="fade-in stagger-4 hover-lift bg-white dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700 p-4 flex items-center gap-3">
        <div className="p-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-600 dark:text-purple-400 shrink-0">
          <FlowerTulip weight="duotone" size={24} />
        </div>
        <div>
          <div className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {deceasedCount}
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">{t('deceased')}</div>
        </div>
      </div>
    </div>
  );
}