"use client";

import { Warning } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { Comparison } from "@/lib/backup/compare";

const NAMES_SHOWN = 20;

interface RestoreReviewProps {
  fileName: string;
  comparison: Comparison;
  busy: boolean;
  progress: { done: number; total: number } | null;
  onCancel: () => void;
  /** Whether to save a copy of what there is now first. */
  onRestore: (keepCopy: boolean) => void;
}

/** What a restore would change, side by side, before anything is replaced. */
export default function RestoreReview({ fileName, comparison: { lists, added, removed, changed }, busy, progress, onCancel, onRestore }: RestoreReviewProps) {
  const t = useTranslations("dataManagement");
  const [keepCopy, setKeepCopy] = useState(true);
  const boxRef = useRef<HTMLElement>(null);
  useEffect(() => boxRef.current?.focus(), []);
  const groups = [{ key: "removed", names: removed }, { key: "added", names: added }, { key: "changed", names: changed }].filter(({ names }) => names.length);
  return (
    <section ref={boxRef} tabIndex={-1} aria-label={t("reviewTitle")} className="card-base scroll-mt-24 space-y-4 p-4 outline-none sm:p-6">
      <div>
        <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("reviewTitle")}</h2>
        <p className="break-words text-base text-stone-600 dark:text-stone-300">{t("reviewNote", { fileName })}</p>
      </div>
      <table className="w-full max-w-xl text-left text-base text-stone-800 dark:text-stone-100">
        <thead>
          <tr className="border-b border-stone-200 dark:border-stone-700">
            <th scope="col" className="py-2 font-semibold">{t("list")}</th>
            <th scope="col" className="py-2 text-right font-semibold">{t("now")}</th>
            <th scope="col" className="py-2 text-right font-semibold">{t("afterRestore")}</th>
          </tr>
        </thead>
        <tbody>
          {lists.map(({ key, now, file }) => (
            <tr key={key} className="border-b border-stone-100 dark:border-stone-700">
              <th scope="row" className="py-2 font-normal">{t(`lists.${key}`)}</th>
              <td className="py-2 text-right tabular-nums">{now}</td>
              <td className={`py-2 text-right tabular-nums ${file !== null && file < now ? "font-bold text-rose-700 dark:text-rose-300" : ""}`}>{file ?? t("stays")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!groups.length && <p className="text-base text-stone-700 dark:text-stone-200">{t("noDifference")}</p>}
      {groups.map(({ key, names }) => (
        <div key={key} className={key === "removed" ? "rounded-xl bg-rose-50 p-3 dark:bg-rose-900/30" : ""}>
          <h3 className={`font-semibold ${key === "removed" ? "text-rose-800 dark:text-rose-200" : "text-stone-900 dark:text-stone-100"}`}>{t(`people.${key}`, { count: names.length })}</h3>
          <p className="text-base text-stone-700 dark:text-stone-200">{names.slice(0, NAMES_SHOWN).join(", ")}{names.length > NAMES_SHOWN && ` ${t("andMore", { count: names.length - NAMES_SHOWN })}`}</p>
        </div>
      ))}
      <label className="flex min-h-11 items-center gap-3 text-base text-stone-800 dark:text-stone-100">
        <input type="checkbox" checked={keepCopy} disabled={busy} onChange={(event) => setKeepCopy(event.target.checked)} className="size-5 accent-teal-700" />
        {t("keepCopy")}
      </label>
      {!keepCopy && <p className="flex items-center gap-2 text-base font-semibold text-rose-700 dark:text-rose-300"><Warning weight="duotone" className="size-5 shrink-0" aria-hidden="true" />{t("irreversibleWarning")}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn min-h-11">{t("cancel")}</button>
        <button type="button" onClick={() => onRestore(keepCopy)} disabled={busy} className="inline-flex min-h-11 items-center rounded-xl bg-rose-700 px-4 text-base font-semibold text-white hover:bg-rose-800 disabled:opacity-60">
          {busy ? (progress ? t("photoProgress", progress) : t("restoring")) : t("continueRestore")}
        </button>
      </div>
    </section>
  );
}
