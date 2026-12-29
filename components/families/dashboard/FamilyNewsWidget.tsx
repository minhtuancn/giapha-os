import { getDb } from '@/lib/db';
import { Megaphone, ArrowRight } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import FamilyNewsForm from './FamilyNewsForm';

interface FamilyNewsWidgetProps {
  slug: string;
  familyId: string;
  canEdit: boolean;
}

export async function FamilyNewsWidget({ slug, familyId, canEdit }: FamilyNewsWidgetProps) {
  const t = await getTranslations('dashboardFamily.news');
  const db = getDb();
  const { data: news } = await db
    .from('family_news')
    .select('*')
    .eq('family_id', familyId)
    .order('created_at', { ascending: false })
    .limit(6)
    .execute();

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-2">
          <Megaphone weight="duotone" size={20} className="text-teal-600 dark:text-teal-400" />
          {t('title')}
        </h3>
        <Link
          href={`/f/${slug}/events`}
          className="text-xs text-teal-700 hover:text-teal-800 dark:text-teal-300 flex items-center gap-1 font-medium hover:translate-x-0.5 transition-transform duration-200 dark:hover:text-teal-300"
        >
          {t('viewAll')} <ArrowRight weight="bold" size={12} />
        </Link>
      </div>

      {canEdit && <FamilyNewsForm familyId={familyId} />}

      {(!news || news.length === 0) && (
        <div className="text-center py-6 text-stone-500 dark:text-stone-500 text-xs">{t('empty')}</div>
      )}
      <div className="space-y-3">
        {(news ?? []).map((item: any) => (
          <article key={item.id} className="border border-stone-100 dark:border-stone-700 rounded-xl p-3">
            <h4 className="text-sm font-semibold text-stone-800 dark:text-stone-100">{item.title}</h4>
            {item.content && (
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-3 whitespace-pre-wrap">{item.content}</p>
            )}
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">
              {new Date(item.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
