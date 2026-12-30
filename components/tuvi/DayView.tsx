"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useDates } from "@/components/DisplayProvider";
import ToolCard from "@/components/tools/ToolCard";
import { dayInVietnam } from "@/lib/events/day";
import type { GioiTinh } from "@/lib/tuvi/types";
import { chonNgay, VIEC, type Viec, xemNgay, type YearMonthDay } from "@/lib/tuvi/xemNgay";
import Advice from "./Advice";
import Rate from "./Rate";
import { FIELD, FIELD_LABEL } from "./YearPicker";

const AHEAD = 90;
const SHOWN = 8;
const partsOf = (day: string): YearMonthDay => {
  const [year, month, date] = day.split("-").map(Number);
  return { year, month, day: date };
};
const written = ({ year, month, day }: YearMonthDay) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const moved = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const ROUND = "flex size-11 shrink-0 items-center justify-center rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700";

/** One day for someone, and the days ahead that suit a work. Without a year of birth the day itself is told. */
export default function DayView({ year, gender }: { year: number | null; gender: GioiTinh }) {
  const t = useTranslations("tuVi");
  const show = useDates();
  const [today] = useState(() => dayInVietnam(Date.now()));
  const [day, setDay] = useState(today);
  const [work, setWork] = useState<Viec>(VIEC[0]);
  const at = partsOf(day);
  const one = xemNgay(at, year);
  const days = useMemo(() => chonNgay(work, partsOf(today), AHEAD, year ? [year] : []), [work, today, year]);
  const facts = [
    [t("dayFacts.lunar"), `${one.amLich}, ${one.canChi}`],
    [t("dayFacts.duty"), `${one.truc}, ${t(one.hoangDao ? "lucky" : "unlucky")}`],
    ...(one.voiTuoi ? [[t("dayFacts.age"), one.voiTuoi.note]] : []),
    [t("dayFacts.good"), one.nen.join(", ")],
    [t("dayFacts.avoid"), one.tranh.join(", ")],
    [t("dayFacts.hours"), one.gioTot.join(", ")],
  ];
  return (
    <>
      <ToolCard title={t("dayTitle")} desc={year ? undefined : t("dayWithoutAge")}>
        <div className="flex items-center gap-2">
          <button type="button" aria-label={t("dayBefore")} onClick={() => setDay(moved(day, -1))} className={ROUND}><CaretLeft weight="bold" className="size-5" /></button>
          <input type="date" aria-label={t("dayTitle")} min="1900-01-31" max="2100-12-31" value={day} onChange={(event) => event.target.value && setDay(event.target.value)} className={`${FIELD} max-w-52`} />
          <button type="button" aria-label={t("dayAfter")} onClick={() => setDay(moved(day, 1))} className={ROUND}><CaretRight weight="bold" className="size-5" /></button>
          {day !== today && <button type="button" onClick={() => setDay(today)} className="btn min-h-11">{t("today")}</button>}
        </div>
        <div aria-live="polite" className="mt-4">
          <p className="flex flex-wrap items-center gap-3 font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{show.day(day)} <Rate rate={one.rate}>{t(`dayRates.${one.rate}`)}</Rate></p>
          {one.kieng && <p className="mt-1 text-base text-amber-800 dark:text-amber-200">{t("avoidedDay", { name: one.kieng })}</p>}
          <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-stone-600 dark:text-stone-300">{label}</dt>
                <dd className="text-base font-semibold text-stone-900 dark:text-stone-100">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </ToolCard>
      <Advice question={{ topic: "day", who: year ? { year, gender } : null, date: at }} />
      <ToolCard title={t("pickDay")} desc={t("pickDayNote", { days: AHEAD })}>
        <label className="block max-w-xs">
          <span className={FIELD_LABEL}>{t("work")}</span>
          <select value={work} onChange={(event) => setWork(event.target.value as Viec)} className={FIELD}>
            {VIEC.map((name, index) => <option key={name} value={name}>{t(`works.${index}`)}</option>)}
          </select>
        </label>
        {days.length ? (
          <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
            {days.slice(0, SHOWN).map((good) => (
              <li key={written(good)}>
                <button type="button" onClick={() => setDay(written(good))} className="flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 border-b border-stone-200 py-2 text-left text-base dark:border-stone-700">
                  <strong className="text-stone-900 dark:text-stone-100">{show.day(written(good))}</strong>
                  <span className="text-stone-700 dark:text-stone-200">{t("lunarDay", { day: good.amLich })}, {good.canChi}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-base text-stone-700 dark:text-stone-200">{t("noDay", { days: AHEAD })}</p>
        )}
      </ToolCard>
    </>
  );
}
