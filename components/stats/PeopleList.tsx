"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import type { Person } from "@/types";

const SHOWN = 30;

/** People folded away under a title; each name opens the record. */
export default function PeopleList({ title, note, people, open }: { title: string; note: string; people: Person[]; open?: boolean }) {
  const t = useTranslations("stats");
  const [all, setAll] = useState(false);
  if (!people.length) return null;
  return (
    <details open={open} className="card-base p-4 sm:p-5">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
        {title}
        <span className="rounded-full bg-stone-100 px-2.5 py-1 font-sans text-sm font-semibold text-stone-800 dark:bg-stone-700 dark:text-stone-100">{people.length}</span>
      </summary>
      <p className="mb-3 max-w-prose text-base text-stone-600 dark:text-stone-300">{note}</p>
      <ul className="flex flex-wrap gap-2">
        {(all ? people : people.slice(0, SHOWN)).map((person) => (
          <li key={person.id}>
            <Link href={`/dashboard/members/${person.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 text-base text-stone-800 hover:border-teal-600 dark:border-stone-600 dark:bg-stone-700 dark:text-stone-100">
              {person.full_name}
              {person.birth_year && <span className="text-sm text-stone-600 dark:text-stone-300">{person.birth_year}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {!all && people.length > SHOWN && <button type="button" onClick={() => setAll(true)} className="btn mt-3 min-h-11">{t("showAllPeople", { count: people.length })}</button>}
    </details>
  );
}
