"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import ToolCard from "@/components/tools/ToolCard";
import type { BirthPerson } from "@/lib/tuvi/load";
import { tuoiHop } from "@/lib/tuvi/xemNgay";
import Advice from "./Advice";
import YearPicker, { choiceOf, FIELD, FIELD_LABEL, THIS_YEAR, yearOf } from "./YearPicker";

const SHOWN = 10;
/** Nobody under eighteen is suggested as a spouse. */
const GROWN = 18;

/** Years of birth that match someone, for those choosing a husband or a wife. */
export default function SpouseYears({ people, initialId }: { people: BirthPerson[]; initialId?: string }) {
  const t = useTranslations("tuVi");
  const [who, setWho] = useState(() => choiceOf(people.find(({ id }) => id === initialId)));
  const [apart, setApart] = useState(8);
  const [all, setAll] = useState(false);
  const year = yearOf(who);
  const found = year && THIS_YEAR - year >= GROWN ? tuoiHop(year, who.gender, year - apart, Math.min(year + apart, THIS_YEAR - GROWN)) : [];
  return (
    <ToolCard title={t("spouseTitle")} desc={t("spouseNote")}>
      <YearPicker label={t("member")} people={people} value={who} onChange={setWho} />
      <label className="mt-3 block max-w-52">
        <span className={FIELD_LABEL}>{t("apart")}</span>
        <select value={apart} onChange={(event) => setApart(Number(event.target.value))} className={FIELD}>
          {[4, 8, 12, 16].map((years) => <option key={years} value={years}>{t("apartYears", { years })}</option>)}
        </select>
      </label>
      <div aria-live="polite" className="mt-4">
        {!year ? <p className="text-base text-stone-700 dark:text-stone-200">{t("needYear")}</p>
          : !found.length ? <p className="text-base text-stone-700 dark:text-stone-200">{t("noSpouse", { age: GROWN })}</p>
          : (
            <>
              <ol className="divide-y divide-stone-200 dark:divide-stone-700">
                {(all ? found : found.slice(0, SHOWN)).map(({ nam, canChi, points, criteria }) => (
                  <li key={nam}>
                    <details className="py-1">
                      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-base text-stone-900 dark:text-stone-100">
                        <span><strong>{nam}</strong> {canChi}</span>
                        <span className="font-semibold">{t("points", { points })}</span>
                      </summary>
                      <ul className="pb-2 text-base text-stone-700 dark:text-stone-200">
                        {criteria.map(({ key, note }) => <li key={key}>{t(`criteria.${key}`)}: {note}</li>)}
                      </ul>
                    </details>
                  </li>
                ))}
              </ol>
              {!all && found.length > SHOWN && <button type="button" onClick={() => setAll(true)} className="btn mt-3 min-h-11">{t("showMore")}</button>}
              <div className="mt-4">
                <Advice question={{ topic: "spouse", who: { year, gender: who.gender }, apart, at: THIS_YEAR }} />
              </div>
            </>
          )}
      </div>
    </ToolCard>
  );
}
