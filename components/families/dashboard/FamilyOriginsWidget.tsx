import { getDb } from '@/lib/db';
import { TreeEvergreen, UsersThree, GitBranch } from '@phosphor-icons/react/ssr';
import { getTranslations } from 'next-intl/server';

interface FamilyOriginsWidgetProps {
  familyId: string;
  familyName: string;
  description: string | null;
}

export async function FamilyOriginsWidget({ familyId, familyName, description }: FamilyOriginsWidgetProps) {
  const t = await getTranslations('dashboardFamily.origins');
  const db = getDb();

  const [{ count: memberCount }, { count: branchCount }, { data: oldest }] = await Promise.all([
    db.from('persons').select('id', { count: 'exact', head: true }).eq('family_id', familyId).execute(),
    db.from('branches').select('id', { count: 'exact', head: true }).eq('family_id', familyId).execute(),
    db.from('persons').select('full_name, birth_year').eq('family_id', familyId).not('birth_year', 'is', null).order('birth_year', { ascending: true }).limit(1).execute(),
  ]);

  return (
    <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-stone-800 rounded-2xl border border-amber-200/60 dark:border-amber-800/40 p-6">
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2.5 bg-amber-100 dark:bg-amber-900/40 rounded-xl text-amber-700">
          <TreeEvergreen weight="duotone" className="size-6" />
        </div>
        <div>
          <h2 className="text-lg font-serif font-bold text-stone-800 dark:text-stone-100">{familyName}</h2>
          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">{t('subtitle')}</p>
        </div>
      </div>

      {description && (
        <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed mb-4 whitespace-pre-wrap line-clamp-4">
          {description}
        </p>
      )}

      <div className="grid grid-cols-3 gap-3 mt-2">
        <div className="bg-white/70 dark:bg-stone-800/70 rounded-xl p-3 text-center">
          <UsersThree weight="duotone" className="size-4 text-amber-600 mx-auto mb-1" />
          <p className="text-lg font-bold text-stone-800 dark:text-stone-100">{memberCount ?? 0}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('members')}</p>
        </div>
        <div className="bg-white/70 dark:bg-stone-800/70 rounded-xl p-3 text-center">
          <GitBranch weight="duotone" className="size-4 text-amber-600 mx-auto mb-1" />
          <p className="text-lg font-bold text-stone-800 dark:text-stone-100">{branchCount ?? 0}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('branches')}</p>
        </div>
        <div className="bg-white/70 dark:bg-stone-800/70 rounded-xl p-3 text-center">
          <TreeEvergreen weight="duotone" className="size-4 text-amber-600 mx-auto mb-1" />
          <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate" title={oldest?.[0]?.full_name}>
            {oldest?.[0]?.full_name ?? '—'}
          </p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('oldestMember')}</p>
        </div>
      </div>
    </div>
  );
}
