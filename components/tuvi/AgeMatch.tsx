"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import ToolCard from "@/components/tools/ToolCard";
import type { BirthPerson } from "@/lib/tuvi/load";
import { hopTuoi } from "@/lib/tuvi/tuoi";
import Advice from "./Advice";
import Rate from "./Rate";
import YearPicker, { choiceOf, NO_CHOICE, yearOf } from "./YearPicker";

/** Whether two people match, by their years of birth. */
export default function AgeMatch({ people, initialId }: { people: BirthPerson[]; initialId?: string }) {
  const t = useTranslations("tuVi");
  const [first, setFirst] = useState(() => choiceOf(people.find(({ id }) => id === initialId)));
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
                    <Rate rate={rate}>{t(`rates.${rate}`)}</Rate>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-base text-stone-700 dark:text-stone-200">{t("needTwoYears")}</p>
          )}
        </div>
      </ToolCard>
      {one && two && <Advice question={{ topic: "match", who: { year: one, gender: first.gender }, other: { year: two, gender: second.gender } }} />}
    </div>
  );
}
