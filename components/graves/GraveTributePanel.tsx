'use client';

import { useDates } from "@/components/DisplayProvider";
import { useLoad } from "@/hooks/useLoad";
import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { customFetch } from '@/utils/api/fetch';
import { Flame, Fire, FlowerLotus, ChatCircleText, CircleNotch } from '@phosphor-icons/react';
import { readableError } from "@/utils/readableError";

interface Tribute {
  id: string;
  kind: string;
  name: string;
  message: string;
  created_at: string;
}

const KIND_ICON = {
  incense: Flame,
  candle: Fire,
  flower: FlowerLotus,
  condolence: ChatCircleText,
} as const;

export default function GraveTributePanel({ graveId }: { graveId: string }) {
  const show = useDates();
  const t = useTranslations('graveTributes');
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [kind, setKind] = useState('incense');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await customFetch(`/api/v1/graves/${graveId}/tributes`);
      if (res.ok) {
        const j = await res.json();
        setTributes(j.tributes || []);
      }
    } catch { /* ignore */ }
  }, [graveId]);

  useLoad(load);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await customFetch(`/api/v1/graves/${graveId}/tributes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grave_id: graveId, kind, name: name.trim() || t('visitor'), message: message.trim() }),
      });
      if (!res.ok) throw new Error(t('failed'));
      setName('');
      setMessage('');
      await load();
    } catch (err) {
      setError(readableError(err, t('failed')));
    } finally {
      setSending(false);
    }
  };

  const counts = {
    incense: tributes.filter((x) => x.kind === 'incense').length,
    candle: tributes.filter((x) => x.kind === 'candle').length,
    flower: tributes.filter((x) => x.kind === 'flower').length,
    condolence: tributes.filter((x) => x.kind === 'condolence').length,
  };

  const kindOptions = [
    { id: 'incense', label: t('incense'), icon: Flame },
    { id: 'candle', label: t('candle'), icon: Fire },
    { id: 'flower', label: t('flower'), icon: FlowerLotus },
    { id: 'condolence', label: t('condolence'), icon: ChatCircleText },
  ];

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 text-center">
        {kindOptions.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.id} className="bg-white/80 dark:bg-stone-800/80 rounded-xl border border-stone-200/60 dark:border-stone-700/60 p-2">
              <Icon weight="duotone" className="size-4 mx-auto mb-1 text-amber-600 dark:text-amber-400" />
              <p className="text-base font-bold text-stone-800 dark:text-stone-100">{counts[k.id as keyof typeof counts]}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">{k.label}</p>
            </div>
          );
        })}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white/80 dark:bg-stone-800/80 rounded-xl border border-stone-200/60 dark:border-stone-700/60 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {kindOptions.map((k) => {
            const Icon = k.icon;
            const active = kind === k.id;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-600'
                }`}
              >
                <Icon weight="duotone" className="size-3.5" />
                {k.label}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('namePlaceholder')}
          className="w-full text-sm bg-transparent border-b border-stone-200 dark:border-stone-700 focus:border-teal-500 outline-none px-1 py-1.5 text-stone-800 dark:text-stone-100 placeholder-stone-400"
        />
        {kind === 'condolence' && (
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('messagePlaceholder')}
            rows={2}
            className="w-full text-xs bg-transparent border border-stone-200 dark:border-stone-700 focus:border-teal-500 outline-none rounded-lg px-2 py-1.5 text-stone-700 dark:text-stone-200 placeholder-stone-400 resize-none"
          />
        )}
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
        >
          {sending ? <CircleNotch className="size-4 animate-spin" /> : <Flame weight="duotone" className="size-4" />}
          {t('send')}
        </button>
      </form>

      {/* List */}
      {tributes.length > 0 && (
        <div className="space-y-2">
          {tributes.slice(0, 20).map((tr) => {
            const Icon = KIND_ICON[tr.kind as keyof typeof KIND_ICON] ?? Flame;
            return (
              <div key={tr.id} className="bg-white/70 dark:bg-stone-800/70 rounded-lg border border-stone-200/40 dark:border-stone-700/40 p-3 flex items-start gap-2.5">
                <Icon weight="duotone" className="size-4 text-amber-600 mt-0.5 shrink-0 dark:text-amber-400" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">{tr.name}</p>
                  {tr.message && <p className="text-xs text-stone-500 mt-0.5 whitespace-pre-wrap dark:text-stone-400">{tr.message}</p>}
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    {show.day(tr.created_at)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
