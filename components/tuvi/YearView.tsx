"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import ToolCard from "@/components/tools/ToolCard";
import type { GioiTinh } from "@/lib/tuvi/types";
import { xemNam } from "@/lib/tuvi/xemNgay";
import Advice from "./Advice";
import Rate from "./Rate";
import { FIELD, FIELD_LABEL } from "./YearPicker";

const YEARS = 12;

/** What a lunar year and its months hold for someone. */
export default function YearView({ year, gender, thisYear }: { year: number; gender: GioiTinh; thisYear: number }) {
  const t = useTranslations("tuVi");
  const [at, setAt] = useState(thisYear);
  const [month, setMonth] = useState(1);
  const { canChi, tuoi, sao, voiTuoi, tamTai, kimLau, hoangOc, thang, rate } = xemNam(year, gender, at);
  const facts = [
    { label: t("yearFacts.star", { name: sao.ten }), value: sao.note, rate: sao.rate },
    { label: t("yearFacts.age"), value: voiTuoi.note, rate: voiTuoi.rate },
    { label: t("yearFacts.tamTai"), value: t(tamTai ? "yearFacts.tamTaiHit" : "yearFacts.none"), rate: tamTai ? "bad" as const : "good" as const },
    { label: t("yearFacts.building"), value: [kimLau, hoangOc.ten].filter(Boolean).join(", "), rate: !kimLau && hoangOc.tot && !tamTai ? "good" as const : "bad" as const },
  ];
  return (
    <>
      <ToolCard title={t("yearAhead")}>
        <label className="block max-w-52">
          <span className={FIELD_LABEL}>{t("year")}</span>
          <select value={at} onChange={(event) => setAt(Number(event.target.value))} className={FIELD}>
            {Array.from({ length: YEARS }, (_, step) => thisYear + step).map((one) => <option key={one} value={one}>{one}</option>)}
          </select>
        </label>
        <div aria-live="polite" className="mt-4">
          <p className="flex flex-wrap items-center gap-3 font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("yearLine", { name: canChi, age: tuoi })} <Rate rate={rate}>{t(`dayRates.${rate}`)}</Rate></p>
          <ul className="mt-3 divide-y divide-stone-200 dark:divide-stone-700">
            {facts.map((fact) => (
              <li key={fact.label} className="flex items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block text-sm text-stone-600 dark:text-stone-300">{fact.label}</span>
                  <span className="text-base font-semibold text-stone-900 dark:text-stone-100">{fact.value}</span>
                </span>
                <Rate rate={fact.rate}>{t(`dayRates.${fact.rate}`)}</Rate>
              </li>
            ))}
          </ul>
        </div>
      </ToolCard>
      <Advice question={{ topic: "year", who: { year, gender }, at }} />
      <ToolCard title={t("months")} desc={t("monthsNote")}>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {thang.map((month) => (
            <li key={month.thang} className="flex min-h-12 items-center justify-between gap-3 border-b border-stone-200 py-2 dark:border-stone-700">
              <span className="min-w-0 text-base text-stone-800 dark:text-stone-100"><strong>{t("monthName", { month: month.thang })}</strong> <span className="text-sm text-stone-600 dark:text-stone-300">{month.note}</span></span>
              <Rate rate={month.rate}>{t(`dayRates.${month.rate}`)}</Rate>
            </li>
          ))}
        </ul>
        <label className="mt-4 block max-w-52">
          <span className={FIELD_LABEL}>{t("adviceMonth")}</span>
          <select value={month} onChange={(event) => setMonth(Number(event.target.value))} className={FIELD}>
            {thang.map((one) => <option key={one.thang} value={one.thang}>{t("monthName", { month: one.thang })}</option>)}
          </select>
        </label>
      </ToolCard>
      <Advice question={{ topic: "month", who: { year, gender }, at, month }} />
    </>
  );
}
