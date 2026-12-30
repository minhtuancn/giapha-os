"use client";

import { Cake, WarningCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { findingsOf, honouredIn } from "@/lib/stats/checks";
import type { Person, Relationship } from "@/types";

const SHOWN = 6;
const ROW = "flex min-h-11 items-center gap-3 py-2 text-base text-stone-800 hover:text-teal-700 hover:underline dark:text-stone-100 dark:hover:text-teal-300";

/** What a reader should know at a glance: who is to be honoured, and what in the records cannot be right. */
export default function Notable({ people, relationships }: { people: Person[]; relationships: Relationship[] }) {
  const t = useTranslations("stats");
  const [all, setAll] = useState(false);
  const year = new Date().getFullYear();
  const findings = useMemo(() => findingsOf(people, relationships, year), [people, relationships, year]);
  const honoured = useMemo(() => [year, year + 1].flatMap((at) => honouredIn(people, at).map((one) => ({ ...one, at }))), [people, year]);
  if (!findings.length && !honoured.length) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {honoured.length > 0 && (
        <section className="card-base p-4 sm:p-5">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("honoured")}</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">{t("honouredNote")}</p>
          <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-700">
            {honoured.slice(0, SHOWN * 2).map(({ person, age, at }) => (
              <li key={`${person.id}-${at}`}>
                <Link href={`/dashboard/members/${person.id}`} className={ROW}>
                  <Cake weight="duotone" className="size-5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span className="min-w-0 flex-1 break-words">{person.full_name}</span>
                  <span className="shrink-0 text-stone-600 dark:text-stone-300">{t("honouredAge", { age, year: String(at) })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {findings.length > 0 && (
        <section className="card-base p-4 sm:p-5">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("toCheck", { count: findings.length })}</h2>
          <p className="text-sm text-stone-600 dark:text-stone-300">{t("toCheckNote")}</p>
          <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-700">
            {(all ? findings : findings.slice(0, SHOWN)).map(({ key, personId, values }, index) => (
              <li key={`${key}-${personId}-${index}`}>
                <Link href={`/dashboard/members/${personId}`} className={ROW}>
                  <WarningCircle weight="duotone" className="size-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                  <span className="min-w-0 break-words">{t(`checks.${key}`, values)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!all && findings.length > SHOWN && <button type="button" onClick={() => setAll(true)} className="btn mt-2 min-h-11">{t("showAll", { count: findings.length })}</button>}
        </section>
      )}
    </div>
  );
}
