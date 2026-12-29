'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';


interface PersonMini { id: string; full_name: string; gender?: string; birth_year?: number | null }
interface RelMini { type?: string; person_a: string; person_b: string }

interface FamilyRelationsSuggestProps {
  personId: string;
  persons: PersonMini[];
  relationships: RelMini[];
  onSelect?: (id: string) => void;
}

// Gợi ý gọn: cha mẹ, anh chị em ruột, con cái — chỉ hiển thị khi có dữ liệu.
export default function FamilyRelationsSuggest({ personId, persons, relationships, onSelect }: FamilyRelationsSuggestProps) {
  const t = useTranslations('memberDetail');
  const byId = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);

  const groups = useMemo(() => {
    const parents: PersonMini[] = [];
    const siblings: PersonMini[] = [];
    const children: PersonMini[] = [];
    const parentIds = new Set<string>();
    // Children of this person: parent-child where person_a === personId
    for (const r of relationships) {
      const isChildRel = r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child';
      if (!isChildRel) continue;
      if (r.person_a === personId) {
        const c = byId.get(r.person_b);
        if (c && c.id !== personId) children.push(c);
      } else if (r.person_b === personId) {
        const p = byId.get(r.person_a);
        if (p) { parents.push(p); parentIds.add(p.id); }
      }
    }
    // Siblings: same parent(s)
    for (const r of relationships) {
      const isChildRel = r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child';
      if (!isChildRel) continue;
      if (r.person_b === personId) continue;
      if (parentIds.has(r.person_a)) {
        const sib = byId.get(r.person_b);
        if (sib && sib.id !== personId && !siblings.some((x) => x.id === sib.id)) siblings.push(sib);
      }
    }
    return { parents, siblings, children };
  }, [personId, relationships, byId]);

  const sections: Array<{ key: string; label: string; items: PersonMini[] }> = [
    { key: 'parents', label: t('familyParents'), items: groups.parents },
    { key: 'siblings', label: t('familySiblings'), items: groups.siblings },
    { key: 'children', label: t('familyChildren'), items: groups.children },
  ];
  const visible = sections.filter((s) => s.items.length > 0);
  if (visible.length === 0) return null;

  return (
    <div className="space-y-4">
      {visible.map((section) => (
        <div key={section.key}>
          <p className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-widest mb-2">{section.label}</p>
          <div className="flex flex-wrap gap-2">
            {section.items.slice(0, 8).map((p) => (
              <button
                key={p.id}
                onClick={() => onSelect?.(p.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100/80 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-sm font-medium text-stone-700 dark:text-stone-200 hover:border-teal-300 hover:text-teal-700 transition-colors dark:hover:border-teal-800 dark:hover:text-teal-300"
              >
                <span className={`size-2 rounded-full ${p.gender === 'male' ? 'bg-emerald-400' : p.gender === 'female' ? 'bg-rose-400' : 'bg-stone-400'}`} />
                <span className="truncate max-w-[140px]">{p.full_name}</span>
                {p.birth_year && <span className="text-xs text-stone-500 dark:text-stone-400">({p.birth_year})</span>}
              </button>
            ))}
            {section.items.length > 8 && <span className="text-xs text-stone-500 dark:text-stone-400 self-center">+{section.items.length - 8}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
