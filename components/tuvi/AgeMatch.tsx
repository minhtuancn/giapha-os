"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import ToolCard from "@/components/tools/ToolCard";
import type { BirthPerson } from "@/lib/tuvi/load";
import { type DanhGia, hopTuoi } from "@/lib/tuvi/tuoi";
import YearPicker, { NO_CHOICE, yearOf } from "./YearPicker";

const LOOK: Record<DanhGia, string> = {
  good: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100",
  neutral: "bg-stone-200 text-stone-900 dark:bg-stone-700 dark:text-stone-100",
  bad: "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-100",
};

/** Whether two people match, by their years of birth. */
export default function AgeMatch({ people }: { people: BirthPerson[] }) {
  const t = useTranslations("tuVi");
  const [first, setFirst] = useState(NO_CHOICE);
  const [second, setSecond] = useState({ ...NO_CHOICE, gender: -1 as const } as typeof NO_CHOICE);
  const [one, two] = [yearOf(first), yearOf(second)];
  const result = one && two ? hopTuoi({ nam: one, gioiTinh: first.gender }, { nam: two, gioiTinh: second.gender }) : null;
  return (
    <div className="space-y-6">
      <ToolCard title={t("whose")}>
        <div className="space-y-5">
          <YearPicker label={t("firstMember")} people={people} value={first} onChange={setFirst} />
          <YearPicker label={t("secondMember")} people={people} value={second} onChange={setSecond} />
        </div>
      </ToolCard>
      <ToolCard title={t("matchResult")}>
        <div aria-live="polite">
          {result ? (
            <>
              <p className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("points", { points: result.points })}</p>
              <ul className="mt-4 divide-y divide-stone-200 dark:divide-stone-700">
                {result.criteria.map(({ key, rate, note }) => (
                  <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span>
                      <span className="block text-sm text-stone-600 dark:text-stone-300">{t(`criteria.${key}`)}</span>
                      <span className="text-base font-semibold text-stone-900 dark:text-stone-100">{note}</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-sm font-semibold ${LOOK[rate]}`}>{t(`rates.${rate}`)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-base text-stone-700 dark:text-stone-200">{t("needTwoYears")}</p>
          )}
        </div>
      </ToolCard>
      <p className="text-sm text-stone-600 dark:text-stone-300">{t("disclaimer")}</p>
    </div>
  );
}
