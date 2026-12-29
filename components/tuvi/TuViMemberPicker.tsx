'use client'

import { useState } from 'react'
import TuViChart from './TuViChart'
import { useTranslations } from 'next-intl'
import { CaretDown } from '@phosphor-icons/react'

interface Props {
  members: { id: string; full_name: string }[];
  initialMemberId?: string;
}

export default function TuViMemberPicker({ members, initialMemberId }: Props) {
  const t = useTranslations('tuVi')
  const [memberId, setMemberId] = useState(initialMemberId ?? '');

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm font-semibold text-stone-700 dark:text-stone-200 shrink-0">
          {t('selectMember')}
        </label>
        <div className="relative flex-1 max-w-sm">
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="w-full appearance-none rounded-xl border border-stone-200 dark:border-stone-600 bg-white dark:bg-stone-700 px-4 py-2.5 pr-10 text-sm font-medium text-stone-800 dark:text-stone-100 shadow-sm focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-colors"
          >
            <option value="">{t('selectMemberHint')}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.full_name}</option>
            ))}
          </select>
          <CaretDown className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
        </div>
      </div>
      <TuViChart memberId={memberId || undefined} />
    </div>
  );
}
