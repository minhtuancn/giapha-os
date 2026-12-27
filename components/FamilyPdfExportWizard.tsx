'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { customFetch } from '@/utils/api/fetch';
import { Download, FilePdf, Eye, CircleNotch } from '@phosphor-icons/react';
import PersonSelector from './PersonSelector';
import type { Person, Relationship } from '@/types';

interface FamilyPdfExportWizardProps {
  familyId?: string;
  familyName: string;
  branchId?: string | null;
  persons: Person[];
  relationships: Relationship[];
}

const PAPER_OPTIONS = [
  { id: 'a4', label: 'A4' },
  { id: 'a3', label: 'A3' },
  { id: 'a2', label: 'A2' },
  { id: 'a1', label: 'A1' },
] as const;

export default function FamilyPdfExportWizard({
  familyId,
  familyName,
  branchId,
  persons,
  relationships,
}: FamilyPdfExportWizardProps) {
  const t = useTranslations('pdfExportWizard');
  const [rootId, setRootId] = useState<string | null>(null);
  const [genFrom, setGenFrom] = useState(1);
  const [genTo, setGenTo] = useState(99);
  const [hideDau, setHideDau] = useState(false);
  const [hideRe, setHideRe] = useState(false);
  const [hideNu, setHideNu] = useState(false);
  const [size, setSize] = useState<string>('a4');
  const [orientation, setOrientation] = useState<string>('landscape');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Xem trước thống kê từ gốc được chọn (client-side estimate)
  const preview = useMemo(() => {
    let ps = persons;
    let rs = relationships;
    if (branchId) {
      const ids = new Set(ps.filter((p) => p.branch_id === branchId).map((p) => p.id));
      ps = ps.filter((p) => ids.has(p.id));
      rs = rs.filter((r) => ids.has(r.person_a) && ids.has(r.person_b));
    }
    if (rootId) {
      const children = new Map<string, string[]>();
      const spouses = new Map<string, string[]>();
      for (const r of rs) {
        if (r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child') {
          const arr = children.get(r.person_a) ?? [];
          arr.push(r.person_b);
          children.set(r.person_a, arr);
        } else if (r.type === 'marriage' || r.type === 'spouse') {
          const a = spouses.get(r.person_a) ?? [];
          a.push(r.person_b);
          spouses.set(r.person_a, a);
          const b = spouses.get(r.person_b) ?? [];
          b.push(r.person_a);
          spouses.set(r.person_b, b);
        }
      }
      const ids = new Set<string>();
      const q = [rootId];
      while (q.length && ids.size < 10000) {
        const cur = q.shift()!;
        if (ids.has(cur)) continue;
        ids.add(cur);
        for (const s of spouses.get(cur) ?? []) if (!ids.has(s)) { ids.add(s); q.push(s); }
        for (const c of children.get(cur) ?? []) q.push(c);
      }
      ps = ps.filter((p) => ids.has(p.id));
      rs = rs.filter((r) => ids.has(r.person_a) && ids.has(r.person_b));
    }
    if (hideDau) ps = ps.filter((p) => !(p.is_in_law && p.gender === 'female'));
    if (hideRe) ps = ps.filter((p) => !(p.is_in_law && p.gender === 'male'));
    if (hideNu) ps = ps.filter((p) => p.gender !== 'female');
    const married = new Set<string>();
    const couples = new Set<string>();
    for (const r of rs) {
      if (r.type === 'marriage' || r.type === 'spouse') {
        married.add(r.person_a); married.add(r.person_b);
        couples.add([r.person_a, r.person_b].sort().join('|'));
      }
    }
    const nowY = new Date().getFullYear();
    let male = 0, female = 0, singleUnder40 = 0, kids = 0, elderly = 0;
    for (const p of ps) {
      if (p.gender === 'male') male++;
      if (p.gender === 'female') female++;
      const age = p.birth_year ? nowY - p.birth_year : null;
      if (age !== null && age < 40 && !married.has(p.id)) singleUnder40++;
      if (age !== null && age < 15) kids++;
      if (age !== null && age > 70) elderly++;
    }
    return { total: ps.length, male, female, couples: couples.size, singleUnder40, kids, elderly };
  }, [persons, relationships, branchId, rootId, hideDau, hideRe, hideNu]);

  const rootName = rootId ? persons.find((p) => p.id === rootId)?.full_name : null;

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (familyId) headers['x-family-id'] = familyId;
      const params = new URLSearchParams({
        size, orientation,
        ...(branchId ? { branchId } : {}),
        ...(rootId ? { rootId } : {}),
        genFrom: String(genFrom),
        genTo: String(genTo),
        hideDau: String(hideDau),
        hideRe: String(hideRe),
        hideNu: String(hideNu),
        familyName,
      });
      const res = await customFetch(`/api/v1/export/giapha-pdf?${params}`, { headers });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || t('exportFailed'));
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gia-pha-${rootName ? rootName.replace(/\s+/g, '-') : familyName}-${new Date().toISOString().split('T')[0]}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('exportFailed'));
    } finally {
      setExporting(false);
    }
  };

  const inputCls = 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 rounded-lg border border-stone-300 dark:border-stone-600 px-3 py-2 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none';

  return (
    <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-amber-100 dark:bg-amber-900/40 rounded-xl text-amber-700 dark:text-amber-300">
          <FilePdf weight="duotone" className="size-6" />
        </div>
        <div>
          <h2 className="text-lg font-serif font-bold text-stone-800 dark:text-stone-100">{t('title')}</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">{t('subtitle')}</p>
        </div>
      </div>

      {/* Bước 1: chọn gốc cây */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-stone-700 dark:text-stone-200">
          {t('stepRoot')}
        </label>
        <PersonSelector
          persons={persons}
          selectedId={rootId ?? undefined}
          onSelect={(id) => setRootId(id)}
          placeholder={t('rootPlaceholder')}
        />
        {rootName && <p className="text-xs text-teal-700 dark:text-teal-300">{t('rootSelected', { name: rootName })}</p>}
      </div>

      {/* Bước 2: đời + ẩn dâu/rể/nữ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">{t('genFrom')}</label>
          <input type="number" min={1} value={genFrom} onChange={(e) => setGenFrom(Number(e.target.value) || 1)} className={inputCls + ' w-full'} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">{t('genTo')}</label>
          <input type="number" min={1} value={genTo} onChange={(e) => setGenTo(Number(e.target.value) || 99)} className={inputCls + ' w-full'} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">{t('paperSize')}</label>
          <select value={size} onChange={(e) => setSize(e.target.value)} className={inputCls + ' w-full'}>
            {PAPER_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">{t('orientation')}</label>
          <select value={orientation} onChange={(e) => setOrientation(e.target.value)} className={inputCls + ' w-full'}>
            <option value="landscape">{t('landscape')}</option>
            <option value="portrait">{t('portrait')}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <input type="checkbox" checked={hideDau} onChange={(e) => setHideDau(e.target.checked)} className="rounded text-teal-600 focus:ring-teal-500 dark:text-teal-400" />
          {t('hideDau')}
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <input type="checkbox" checked={hideRe} onChange={(e) => setHideRe(e.target.checked)} className="rounded text-teal-600 focus:ring-teal-500 dark:text-teal-400" />
          {t('hideRe')}
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-700 dark:text-stone-200 cursor-pointer">
          <input type="checkbox" checked={hideNu} onChange={(e) => setHideNu(e.target.checked)} className="rounded text-teal-600 focus:ring-teal-500 dark:text-teal-400" />
          {t('hideNu')}
        </label>
      </div>

      {/* Xem trước thống kê */}
      <div className="bg-stone-50 dark:bg-stone-900/50 rounded-xl border border-stone-200/60 dark:border-stone-700/60 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wide mb-3">
          <Eye weight="duotone" className="size-4" /> {t('preview')}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-stone-800 dark:text-stone-100">{preview.total}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('total')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{preview.male}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('male')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-rose-600 dark:text-rose-400">{preview.female}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('female')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-amber-600 dark:text-amber-400">{preview.couples}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('couples')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-teal-600 dark:text-teal-400">{preview.singleUnder40}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('singleUnder40')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-sky-600 dark:text-sky-400">{preview.kids}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('kids')}</p></div>
          <div className="bg-white dark:bg-stone-800 rounded-lg p-2"><p className="text-lg font-bold text-orange-600 dark:text-orange-400">{preview.elderly}</p><p className="text-[10px] text-stone-500 dark:text-stone-400">{t('elderly')}</p></div>
        </div>
      </div>

      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      <button
        onClick={handleExport}
        disabled={exporting}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-colors"
      >
        {exporting ? <CircleNotch className="size-4 animate-spin" /> : <Download weight="duotone" className="size-4" />}
        {exporting ? t('exporting') : t('exportButton')}
      </button>
    </div>
  );
}
