"use client";

import Elsewhere from "@/components/relatives/Elsewhere";
import { apiClient } from "@/utils/api/client";
import { CircleNotch, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

export interface FoundPerson {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

/** Finds a member of the current family by name, or of another one the user looks after; the search runs on the server. */
export default function PersonSearchField({
  label,
  value,
  onChange,
  excludeIds = [],
}: {
  label: string;
  value: FoundPerson | null;
  onChange: (person: FoundPerson | null) => void;
  excludeIds?: string[];
}) {
  const t = useTranslations("personSelector");
  const id = useId();
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<{ term: string; persons: FoundPerson[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = term.trim();
  const searching = query !== "" && found?.term !== query;

  useEffect(() => {
    if (!query) return;
    let current = true;
    const timer = setTimeout(async () => {
      const res = await apiClient.get(
        `/api/v1/persons/search?limit=20&sort_by=full_name&sort_direction=asc&q=${encodeURIComponent(query)}`,
      );
      if (!current) return;
      const data = res.data as { persons?: FoundPerson[] } | null;
      setFound({ term: query, persons: data?.persons ?? [] });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  const describe = (person: FoundPerson) =>
    [
      person.birth_year,
      person.generation != null ? t("generation", { generation: person.generation }) : null,
    ].filter(Boolean).join(" · ");

  if (value) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold text-stone-700 dark:text-stone-200">{label}</p>
        <div className="flex min-h-11 items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm dark:border-teal-800 dark:bg-teal-900/30">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-stone-800 dark:text-stone-100">{value.full_name}</span>
            <span className="text-xs text-stone-500 dark:text-stone-400">{describe(value)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
            aria-label={t("remove", { name: value.full_name })}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-white hover:text-stone-800 dark:hover:bg-stone-800 dark:hover:text-stone-100 dark:text-stone-400"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  const results = (found?.persons ?? []).filter((person) => !excludeIds.includes(person.id));

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-stone-700 dark:text-stone-200">{label}</label>
      <div className="relative">
        <MagnifyingGlass weight="duotone" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
        <input
          id={id}
          ref={inputRef}
          type="search"
          autoComplete="off"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            // Enter would submit the form around this field.
            if (e.key === "Enter") e.preventDefault();
          }}
          placeholder={t("searchPlaceholder")}
          className="block w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-4 text-sm text-stone-900 placeholder-stone-500 shadow-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:bg-stone-800 dark:text-stone-100 dark:placeholder-stone-400 dark:border-stone-600"
        />
        {searching && <CircleNotch className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-stone-500 dark:text-stone-400" />}
      </div>
      {query !== "" && !searching && (
        results.length > 0 ? (
          <ul aria-label={label} className="mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm dark:border-stone-700 dark:bg-stone-800">
            {results.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(person);
                    setTerm("");
                    setFound(null);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-stone-800 hover:bg-teal-50 dark:text-stone-100 dark:hover:bg-teal-900/30"
                >
                  <span className="truncate font-medium">{person.full_name}</span>
                  <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">{describe(person)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">{t("noResults")}</p>
        )
      )}
      <Elsewhere
        query={query}
        excludeIds={excludeIds}
        onFound={(person) => {
          onChange(person);
          setTerm("");
          setFound(null);
        }}
      />
    </div>
  );
}
