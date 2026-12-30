"use client";

import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { TreeFilters } from "./useTreeFilters";

/** How many generations to show, one tap each. */
const COUNTS = [2, 3, 4, 5, 6];

const HEADING = "mb-2 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400";

/** How many of the filters leave somebody out. */
export const activeFilters = ({ hideRes, hideDau, hideMales, hideFemales, genFrom, genTo }: TreeFilters) =>
  [hideRes, hideDau, hideMales, hideFemales, genFrom != null || genTo != null].filter(Boolean).length;

/** Which generations a view shows: so many of them, or from one to another. */
export function GenerationFields({ filters: { genFrom, setGenFrom, genTo, setGenTo } }: { filters: TreeFilters }) {
  const t = useTranslations("tree.toolbar");
  const first = genFrom ?? 1;
  const shown = genTo === null ? null : genTo - first + 1;
  return (
    <fieldset>
      <legend className={HEADING}>{t("generationRange")}</legend>
      <div role="group" aria-label={t("genCount")} className="mb-3">
        <p className="mb-1 text-xs text-stone-600 dark:text-stone-300">{t("genCount")}</p>
        <div className="grid grid-cols-6 gap-1">
          {[...COUNTS, null].map((count) => (
            <button
              key={count ?? "all"}
              type="button"
              aria-pressed={shown === count}
              aria-label={count === null ? t("genAll") : t("genCountOf", { count })}
              onClick={() => setGenTo(count === null ? null : first + count - 1)}
              className="min-h-11 rounded-lg border border-stone-300 text-sm font-semibold text-stone-700 aria-pressed:border-teal-600 aria-pressed:bg-teal-600 aria-pressed:text-white dark:border-stone-600 dark:text-stone-200"
            >
              {count ?? "∞"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {(
          [
            ["genFrom", genFrom, setGenFrom, "1"],
            ["genTo", genTo, setGenTo, "∞"],
          ] as const
        ).map(([name, value, change, placeholder]) => (
          <label key={name} className="min-w-0 flex-1 text-xs text-stone-600 dark:text-stone-300">
            {t(name)}
            <input
              type="number"
              min={1}
              value={value ?? ""}
              placeholder={placeholder}
              onChange={(e) => change(e.target.value === "" ? null : Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="mt-1 h-11 w-full rounded-lg border border-stone-300 bg-white px-2 text-center text-base dark:border-stone-600 dark:bg-stone-900"
            />
          </label>
        ))}
        {(genFrom != null || genTo != null) && (
          <button
            type="button"
            onClick={() => {
              setGenFrom(null);
              setGenTo(null);
            }}
            aria-label={t("resetGen")}
            className="mt-5 flex size-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-700"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    </fieldset>
  );
}

/** Whom a view leaves out. */
export function PeopleFields({ filters }: { filters: TreeFilters }) {
  const t = useTranslations("tree.toolbar");
  const { hideRes, setHideRes, hideDau, setHideDau, hideMales, setHideMales, hideFemales, setHideFemales } = filters;
  const hideWomen = (hide: boolean) => {
    setHideFemales(hide);
    setHideDau(hide);
    setHideRes(hide);
  };
  return (
    <fieldset>
      <legend className={HEADING}>{t("dataFilters")}</legend>
      {(
        [
          ["hideInLawFemale", hideDau, setHideDau],
          ["hideInLawMale", hideRes, setHideRes],
          ["hideMale", hideMales, setHideMales],
          ["hideFemale", hideFemales, hideWomen],
        ] as const
      ).map(([name, checked, change]) => (
        <label key={name} className="flex min-h-9 cursor-pointer select-none items-center gap-2 text-sm text-stone-700 hover:text-stone-900 dark:text-stone-300 dark:hover:text-stone-100">
          <input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} className="size-4 cursor-pointer accent-teal-600" />
          {t(name)}
        </label>
      ))}
      {hideFemales && <p className="ml-6 text-xs text-stone-500 dark:text-stone-400">{t("maleOnlyHint")}</p>}
    </fieldset>
  );
}
