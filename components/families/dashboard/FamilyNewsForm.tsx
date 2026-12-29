'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { customFetch } from '@/utils/api/fetch';
import { PaperPlaneTilt, CircleNotch } from '@phosphor-icons/react';
import { readableError } from "@/utils/readableError";

export default function FamilyNewsForm({ familyId }: { familyId: string }) {
  const t = useTranslations('dashboardFamily.news');
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setPosting(true);
    setError(null);
    try {
      const token = localStorage.getItem('access_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-family-id': familyId };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await customFetch(`/api/v1/family-news?family_id=${familyId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title: title.trim(), content: content.trim() }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error || t('postFailed'));
      }
      setTitle('');
      setContent('');
      router.refresh();
    } catch (err) {
      setError(readableError(err, t('postFailed')));
    } finally {
      setPosting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border border-dashed border-stone-200 dark:border-stone-700 rounded-xl p-3 space-y-2">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t('titlePlaceholder')}
        className="w-full text-sm bg-transparent border-b border-stone-200 dark:border-stone-700 focus:border-teal-500 outline-none px-1 py-1.5 text-stone-800 dark:text-stone-100 placeholder-stone-400"
      />
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={t('contentPlaceholder')}
        rows={2}
        className="w-full text-xs bg-transparent border border-stone-200 dark:border-stone-700 focus:border-teal-500 outline-none rounded-lg px-2 py-1.5 text-stone-700 dark:text-stone-200 placeholder-stone-400 resize-none"
      />
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      <button
        type="submit"
        disabled={posting || !title.trim()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
      >
        {posting ? <CircleNotch className="size-3.5 animate-spin" /> : <PaperPlaneTilt weight="duotone" className="size-3.5" />}
        {t('post')}
      </button>
    </form>
  );
}
