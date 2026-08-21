'use client';

import { useTranslations } from 'next-intl';
import { Sun, Moon, Sparkle, LinkSimple } from '@phosphor-icons/react';

interface FavLink {
  label: string;
  href: string;
  icon?: string;
}

// Ngày tốt/xấu (hoàng đạo / hắc đạo) theo Can Chi ngày + các mẹo dân gian.
function getDayQuality(date: Date): { label: string; isGood: boolean; detail: string } {
  const days = Math.floor((date.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const stems = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
  const branches = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
  const stem = stems[((days % 10) + 10) % 10];
  const branch = branches[((days % 12) + 12) % 12];
  const canChi = `${stem} ${branch}`;
  // Hoàng đạo (tốt) khi ngày thuộc các chi: Dần, Thân, Tỵ, Hợi, Mão, Dậu
  const goodBranches = ['Dần','Thân','Tỵ','Hợi','Mão','Dậu'];
  const isGood = goodBranches.includes(branch);
  const detail = isGood
    ? `Ngày ${canChi} — Hoàng đạo, thuận lợi cho việc khởi sự, cưới hỏi, động thổ.`
    : `Ngày ${canChi} — Hắc đạo, nên tránh việc lớn; phù hợp nghỉ ngơi, tế lễ.`;
  return { label: canChi, isGood, detail };
}

export default function DailyFortuneCard({ favLinks = [] }: { favLinks?: FavLink[] }) {
  const t = useTranslations('dashboardHome');
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const todayQ = getDayQuality(today);
  const tomorrowQ = getDayQuality(tomorrow);

  const fmt = (d: Date) =>
    d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Ngày tốt/xấu hôm nay + ngày mai */}
      <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 flex items-center gap-2">
          <Sparkle weight="duotone" className="size-4 text-amber-500" /> {t('dailyFortune')}
        </h3>
        <div className="space-y-3">
          <div className={`flex items-start gap-2 p-3 rounded-xl border ${todayQ.isGood ? 'bg-emerald-50/70 border-emerald-200/60' : 'bg-rose-50/70 border-rose-200/60'}`}>
            <Sun weight="duotone" className={`size-5 mt-0.5 ${todayQ.isGood ? 'text-emerald-600' : 'text-rose-500'}`} />
            <div>
              <p className="text-xs font-semibold text-stone-600">{fmt(today)}</p>
              <p className={`text-sm font-bold ${todayQ.isGood ? 'text-emerald-700' : 'text-rose-600'}`}>
                {todayQ.isGood ? t('goodDay') : t('badDay')} — {todayQ.label}
              </p>
            </div>
          </div>
          <div className={`flex items-start gap-2 p-3 rounded-xl border ${tomorrowQ.isGood ? 'bg-emerald-50/70 border-emerald-200/60' : 'bg-rose-50/70 border-rose-200/60'}`}>
            <Moon weight="duotone" className={`size-5 mt-0.5 ${tomorrowQ.isGood ? 'text-emerald-600' : 'text-rose-500'}`} />
            <div>
              <p className="text-xs font-semibold text-stone-600">{fmt(tomorrow)}</p>
              <p className={`text-sm font-bold ${tomorrowQ.isGood ? 'text-emerald-700' : 'text-rose-600'}`}>
                {tomorrowQ.isGood ? t('goodDay') : t('badDay')} — {tomorrowQ.label}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-stone-400 leading-snug">{todayQ.detail}</p>
        </div>
      </div>

      {/* Liên kết nhanh (fav) */}
      <div className="lg:col-span-2 bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 p-4 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3 flex items-center gap-2">
          <LinkSimple weight="duotone" className="size-4 text-teal-500" /> {t('quickLinks')}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {favLinks.length === 0 ? (
            <p className="col-span-full text-sm text-stone-400 py-4 text-center">{t('noQuickLinks')}</p>
          ) : favLinks.map((f) => (
            <a
              key={f.href}
              href={f.href}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-50 dark:bg-stone-700/50 border border-stone-200/60 dark:border-stone-600/50 text-sm font-medium text-stone-700 dark:text-stone-200 hover:border-teal-300 hover:text-teal-700 transition-colors"
            >
              <span className="text-lg">{f.icon ?? '🔗'}</span>
              <span className="truncate">{f.label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
