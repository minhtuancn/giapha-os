"use client";

import { useTranslations } from "next-intl";

/** The stones and bricks people know, and any other colour. */
const COLORS = [
  ["bluestone", "#9fadb0"], ["white", "#efece4"], ["black", "#3a3836"], ["red", "#8a3f36"], ["yellow", "#d8bf8a"], ["green", "#6f8f78"], ["brick", "#b9654a"],
] as const;

export default function ColorChoice({ label, value, onChange }: { label: string; value: string | null; onChange: (color: string | null) => void }) {
  const t = useTranslations("areaDesign");
  const swatch = "size-11 shrink-0 rounded-full border-2 border-white shadow-sm outline-2 outline-stone-300 aria-pressed:outline-3 aria-pressed:outline-teal-600 dark:border-stone-900 dark:outline-stone-600";
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-semibold text-stone-700 dark:text-stone-200">{label}</p>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className="min-h-11 rounded-full border border-stone-300 px-4 text-sm font-semibold text-stone-700 aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:text-white dark:border-stone-600 dark:text-stone-200">
          {t("usual")}
        </button>
        {COLORS.map(([name, color]) => (
          <button key={name} type="button" aria-pressed={value === color} aria-label={t(`colors.${name}`)} title={t(`colors.${name}`)} onClick={() => onChange(color)} className={swatch} style={{ backgroundColor: color }} />
        ))}
        <label className="flex min-h-11 items-center gap-2 text-sm text-stone-700 dark:text-stone-200">
          <input type="color" value={value ?? "#cccccc"} onChange={(event) => onChange(event.target.value)} className="size-11 cursor-pointer rounded-lg" />
          {t("otherColor")}
        </label>
      </div>
    </div>
  );
}
