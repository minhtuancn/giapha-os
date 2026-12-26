"use client";

import { useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Heart, UsersThree, Cake, MapPin, TreeEvergreen, CalendarDots, Download, ArrowLeft } from '@phosphor-icons/react';

interface Person {
  id: string;
  full_name: string;
  gender?: string;
  birth_year?: number | null;
  death_year?: number | null;
  is_deceased?: boolean;
  place_of_birth?: string | null;
  current_residence?: string | null;
  is_in_law?: boolean;
}

interface Rel {
  id?: string;
  type?: string;
  person_a: string;
  person_b: string;
  marriage_start_year?: number | null;
  marriage_order?: number | null;
}

interface Props {
  pairId: string;
  persons: Person[];
  relationships: Rel[];
  graves: Array<{ person_id: string; cemetery_name?: string | null }>;
}

// Trang thống kê một cặp đôi như một gia phả mới: con cháu, thông tin gia đình,
// ngày cưới, con đầu lòng, mộ phần, mừng thọ — và xuất PDF nhánh này.
export default function CoupleDetail({ pairId, persons, relationships, graves }: Props) {
  const t = useTranslations('couples');
  const [aId, bId] = useMemo(() => {
    const parts = pairId.split('_');
    return [decodeURIComponent(parts[0] || ''), decodeURIComponent(parts[1] || '')];
  }, [pairId]);

  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const personA = byId.get(aId);
  const personB = byId.get(bId);

  const marriageRel = useMemo(
    () => relationships.find(
      (r) =>
        (r.type === 'marriage' || r.type === 'spouse') &&
        ((r.person_a === aId && r.person_b === bId) || (r.person_a === bId && r.person_b === aId)),
    ),
    [relationships, aId, bId],
  );

  // Descendants (con cháu) BFS from both spouses
  const descendants = useMemo(() => {
    const childrenOf = new Map<string, string[]>();
    for (const r of relationships) {
      if (r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child') {
        const arr = childrenOf.get(r.person_a) ?? [];
        arr.push(r.person_b);
        childrenOf.set(r.person_a, arr);
      }
    }
    const ids = new Set<string>();
    const q = [aId, bId];
    while (q.length) {
      const cur = q.shift()!;
      if (ids.has(cur)) continue;
      ids.add(cur);
      for (const c of childrenOf.get(cur) ?? []) q.push(c);
    }
    return Array.from(ids).map((id) => byId.get(id)).filter(Boolean) as Person[];
  }, [relationships, aId, bId, byId]);

  // Con đầu lòng: child sinh sớm nhất
  const directChildren = useMemo(() => {
    const childIds = new Set<string>();
    for (const r of relationships) {
      if ((r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child') &&
          (r.person_a === aId || r.person_a === bId)) {
        childIds.add(r.person_b);
      }
    }
    return Array.from(childIds).map((id) => byId.get(id)).filter(Boolean) as Person[];
  }, [relationships, aId, bId, byId]);

  if (!personA || !personB) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4 text-center">
        <p className="text-stone-400">{t('notFound')}</p>
        <Link href="/dashboard/stats" className="text-teal-600 hover:underline text-sm mt-2 inline-block dark:text-teal-400">← {t('backToStats')}</Link>
      </div>
    );
  }

  const firstChild = [...directChildren].sort(
    (a, b) => (a.birth_year ?? 9999) - (b.birth_year ?? 9999),
  )[0];
  const deceasedCount = descendants.filter((d) => d.is_deceased).length;
  const graveA = graves.find((g) => g.person_id === aId);
  const graveB = graves.find((g) => g.person_id === bId);
  const spouseNames = `${personA.full_name} — ${personB.full_name}`;
  const weddingYear = marriageRel?.marriage_start_year ?? null;
  // Ước mừng thọ: tuổi của người lớn tuổi nhất trong cặp
  const nowY = new Date().getFullYear();
  const oldestAge = Math.max(
    personA.birth_year ? nowY - personA.birth_year : 0,
    personB.birth_year ? nowY - personB.birth_year : 0,
  );

  return (
    <div className="w-full max-w-5xl mx-auto py-8 px-4 sm:px-6">
      <Link href="/dashboard/stats" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-teal-600 mb-4 dark:text-stone-400 dark:hover:text-teal-400">
        <ArrowLeft weight="duotone" className="size-4" /> {t('backToStats')}
      </Link>

      {/* Header */}
      <div className="bg-gradient-to-br from-rose-50 to-amber-50 dark:from-rose-900/20 dark:to-amber-900/20 rounded-3xl border border-rose-200/60 dark:border-rose-800/40 p-8 text-center mb-8">
        <div className="text-4xl mb-3">💑</div>
        <h1 className="text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
          {personA.full_name} <span className="text-rose-500">❤</span> {personB.full_name}
        </h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-2">
          {weddingYear ? `${t('weddingDate')}: ${weddingYear}` : t('weddingUnknown')}
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          <a
            href={`/api/v1/export/giapha-pdf?rootId=${aId}&familyName=${encodeURIComponent(spouseNames)}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
          >
            <Download weight="duotone" className="size-4" /> {t('exportPdf')}
          </a>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <UsersThree weight="duotone" className="size-5 text-teal-600 mx-auto mb-1 dark:text-teal-400" />
          <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{descendants.length}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('totalDescendants')}</p>
        </div>
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <UsersThree weight="duotone" className="size-5 text-emerald-600 mx-auto mb-1 dark:text-emerald-400" />
          <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{directChildren.length}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('directChildren')}</p>
        </div>
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <Cake weight="duotone" className="size-5 text-rose-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-stone-800 dark:text-stone-100 truncate" title={firstChild?.full_name}>
            {firstChild?.full_name ?? '—'}
          </p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('firstChild')}</p>
        </div>
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <TreeEvergreen weight="duotone" className="size-5 text-stone-500 mx-auto mb-1 dark:text-stone-400" />
          <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{descendants.length - deceasedCount}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('living')}</p>
        </div>
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <CalendarDots weight="duotone" className="size-5 text-purple-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-stone-800 dark:text-stone-100">{deceasedCount}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('deceased')}</p>
        </div>
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-4 text-center dark:border-stone-700/60">
          <Cake weight="duotone" className="size-5 text-amber-500 mx-auto mb-1" />
          <p className="text-lg font-bold text-stone-800 dark:text-stone-100">{oldestAge >= 60 ? t('years', { count: oldestAge }) : '—'}</p>
          <p className="text-[10px] text-stone-500 dark:text-stone-400">{t('longevity')}</p>
        </div>
      </div>

      {/* Couple info */}
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-6 mb-8 dark:border-stone-700/60">
        <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 mb-4 flex items-center gap-2">
          <Heart weight="duotone" className="size-5 text-rose-500" /> {t('coupleInfo')}
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div><dt className="text-stone-500 text-xs font-semibold uppercase mb-1 dark:text-stone-400">{t('husband')}</dt><dd className="font-semibold">{personA.full_name} {personA.birth_year ? `(${personA.birth_year})` : ''}</dd></div>
          <div><dt className="text-stone-500 text-xs font-semibold uppercase mb-1 dark:text-stone-400">{t('wife')}</dt><dd className="font-semibold">{personB.full_name} {personB.birth_year ? `(${personB.birth_year})` : ''}</dd></div>
          <div><dt className="text-stone-500 text-xs font-semibold uppercase mb-1 dark:text-stone-400">{t('weddingDate')}</dt><dd>{weddingYear ?? '—'}</dd></div>
          <div><dt className="text-stone-500 text-xs font-semibold uppercase mb-1 dark:text-stone-400">{t('hometown')}</dt><dd className="flex items-center gap-1"><MapPin weight="duotone" className="size-3.5" />{personA.place_of_birth || personB.place_of_birth || '—'}</dd></div>
          {(graveA || graveB) && (<div className="sm:col-span-2"><dt className="text-stone-500 text-xs font-semibold uppercase mb-1 dark:text-stone-400">{t('grave')}</dt><dd>{(graveA?.cemetery_name || graveB?.cemetery_name || '—')}</dd></div>)}
        </dl>
      </div>

      {/* Descendants list */}
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 p-6 dark:border-stone-700/60">
        <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 mb-4 flex items-center gap-2">
          <UsersThree weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" /> {t('descendantsList')}
        </h2>
        <div className="flex flex-wrap gap-2">
          {descendants.filter((d) => d.id !== aId && d.id !== bId).slice(0, 60).map((d) => (
            <Link
              key={d.id}
              href={`/dashboard/members/${d.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100/80 dark:bg-stone-700/50 border border-stone-200/60 text-sm font-medium text-stone-700 dark:text-stone-200 hover:border-teal-300 hover:text-teal-700 transition-colors dark:border-stone-700/60 dark:hover:border-teal-800 dark:hover:text-teal-300"
            >
              <span className={`size-2 rounded-full ${d.gender === 'male' ? 'bg-emerald-400' : d.gender === 'female' ? 'bg-rose-400' : 'bg-stone-400'}`} />
              <span className="truncate max-w-[140px]">{d.full_name}</span>
              {d.birth_year && <span className="text-xs text-stone-400">({d.birth_year})</span>}
            </Link>
          ))}
          {descendants.length > 60 && <span className="text-xs text-stone-400 self-center">+{descendants.length - 60}</span>}
        </div>
      </div>
    </div>
  );
}
