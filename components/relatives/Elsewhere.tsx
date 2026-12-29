"use client";

import { UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { FoundElsewhere, KinPerson } from "@/lib/family/kin";
import { apiClient } from "@/utils/api/client";

const PROBLEMS = ["taken", "full"] as const;

/**
 * People of that name in the other families the user looks after. One of them is
 * put into the open family, linked as the same person, and handed to `onFound`.
 * Shows nothing when there is nobody.
 */
export default function Elsewhere({ query, onFound, excludeIds = [] }: { query: string; onFound: (person: KinPerson) => void; excludeIds?: string[] }) {
  const t = useTranslations("elsewhere");
  const [found, setFound] = useState<{ query: string; persons: FoundElsewhere[] } | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wanted = query.trim();

  useEffect(() => {
    if (wanted.length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      const response = await apiClient.get<{ persons: FoundElsewhere[] }>(`/api/v1/persons/elsewhere?q=${encodeURIComponent(wanted)}`);
      if (!current) return;
      setFound({ query: wanted, persons: response.data?.persons ?? [] });
      setAsked(null);
      setProblem(null);
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [wanted]);

  const persons = found?.query === wanted ? found.persons.filter(({ here }) => !here || !excludeIds.includes(here.id)) : [];
  if (persons.length === 0) return null;

  const add = async (person: FoundElsewhere, sameAs: string | null) => {
    setBusy(true);
    setProblem(null);
    const response = await apiClient.post<{ person: KinPerson }>("/api/v1/persons/elsewhere", { person_id: person.id, same_as: sameAs });
    setBusy(false);
    if (!response.data?.person) return setProblem(t(`problems.${PROBLEMS.find((known) => known === response.error?.code) ?? "failed"}`));
    onFound(response.data.person);
  };
  const years = ({ birth_year, death_year }: KinPerson) => (birth_year || death_year ? `${birth_year ?? "?"}${death_year ? ` – ${death_year}` : ""}` : t("noYear"));

  return (
    <section aria-label={t("title")} className="mt-2 rounded-xl border border-teal-200 bg-white p-2 dark:border-teal-800 dark:bg-stone-800">
      <h4 className="flex items-center gap-2 px-2 py-1 text-sm font-semibold text-teal-800 dark:text-teal-300">
        <UsersThree weight="duotone" className="size-5" aria-hidden="true" />
        {t("title")}
      </h4>
      <ul className="max-h-96 overflow-y-auto">
        {persons.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              disabled={busy}
              aria-expanded={person.here ? undefined : asked === person.id}
              onClick={() => {
                setProblem(null);
                if (person.here) onFound(person.here);
                else setAsked(asked === person.id ? null : person.id);
              }}
              className="flex min-h-12 w-full flex-wrap items-center gap-x-3 rounded-lg px-2 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/30"
            >
              <span className="text-base font-semibold text-stone-900 dark:text-stone-100">{person.full_name}</span>
              <span className="text-sm text-stone-600 dark:text-stone-300">
                {years(person)} · {person.family}
                {person.here && ` · ${t("here")}`}
              </span>
            </button>
            {asked === person.id && (
              <div className="mb-2 space-y-3 rounded-lg bg-teal-50 p-3 text-base text-stone-800 dark:bg-teal-950/50 dark:text-stone-100">
                <p>{t(person.namesakes.length ? "askSame" : "explain", { name: person.full_name, family: person.family })}</p>
                <div className="flex flex-wrap gap-2">
                  {person.namesakes.map((one) => (
                    <button key={one.id} type="button" disabled={busy} onClick={() => add(person, one.id)} className="btn min-h-11 text-left">
                      {t("same", { name: one.full_name, years: years(one) })}
                    </button>
                  ))}
                  <button type="button" disabled={busy} onClick={() => add(person, null)} className={`${person.namesakes.length ? "btn" : "btn-primary"} min-h-11`}>
                    {t(busy ? "adding" : person.namesakes.length ? "different" : "add")}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setAsked(null)} className="btn min-h-11">
                    {t("cancel")}
                  </button>
                </div>
                {person.namesakes.length > 0 && <p className="text-sm text-stone-700 dark:text-stone-300">{t("explain", { name: person.full_name, family: person.family })}</p>}
                {problem && (
                  <p role="alert" className="text-rose-700 dark:text-rose-300">
                    {problem}
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
