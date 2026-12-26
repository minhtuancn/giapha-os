import React from 'react';
import Link from 'next/link';
import { GitMerge, ArrowRight } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface MiniTreeCardProps {
  slug: string;
}

export async function MiniTreeCard({ slug }: MiniTreeCardProps) {
  const t = await getTranslations('dashboardFamily.treeCard');

  return (
    <div className="bg-linear-to-br from-stone-800 to-stone-900 dark:from-stone-800/90 dark:to-stone-900/90 text-white rounded-2xl p-6 relative overflow-hidden border border-stone-700/60 shadow-md">
      {/* Decorative background circle/icon */}
      <GitMerge
        weight="duotone"
        size={140}
        className="absolute -right-6 -bottom-6 text-stone-700/30 pointer-events-none animate-float"
      />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold mb-3 animate-shimmer">
          <GitMerge weight="bold" size={12} />
          <span>{t("diagram")}</span>
        </div>
        <h3 className="text-lg font-serif font-bold text-stone-100 mb-1">
          {t('title')}
        </h3>
        <p className="text-xs text-stone-300 line-clamp-2 mb-5 max-w-xs">
          {t('description')}
        </p>

        <Link
          href={`/f/${slug}/tree`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-stone-900 font-semibold text-xs rounded-xl transition-all duration-200 shadow-xs hover:shadow-md hover:-translate-y-0.5 animate-pulse-soft"
        >
          <span>{t('button')}</span>
          <ArrowRight weight="bold" size={14} className="group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
}