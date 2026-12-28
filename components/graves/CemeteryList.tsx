"use client";

import { Cube, MapPin, Plus, Tree } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { saveCemetery } from "@/app/actions/cemeteries";
import type { CemeterySummary, GraveSummary } from "@/lib/graves/overview";
import CemeteryForm from "./CemeteryForm";
import { NEW_CEMETERY } from "./cemeteryInput";

/** The cemeteries of the family, and names on grave records that could become one. */
export default function CemeteryList({ cemeteries, graves, canEdit }: { cemeteries: CemeterySummary[]; graves: GraveSummary[]; canEdit: boolean }) {
  const t = useTranslations("cemeteries");
  const format = useFormatter();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const unmanaged = [...new Set(graves.filter(({ cemeteryId }) => !cemeteryId).map(({ cemetery }) => cemetery))].filter((name) => name !== null);

  const adopt = (name: string) =>
    startTransition(async () => {
      setError(null);
      const result = await saveCemetery(null, { ...NEW_CEMETERY, name }).catch(() => ({ ok: false, error: "failed" }) as const);
      if (result.ok) router.push(`/dashboard/cemeteries/${result.id}`);
      else setError(t(`errors.${result.error}`));
    });

  return (
    <div className="space-y-6">
      {canEdit &&
        (adding ? (
          <CemeteryForm onCancel={() => setAdding(false)} />
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="btn-primary min-h-11 gap-2">
            <Plus weight="bold" className="size-4" aria-hidden="true" />
            {t("add")}
          </button>
        ))}

      {cemeteries.length === 0 && !adding && (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
          <Tree weight="duotone" className="mx-auto size-10 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <p className="mx-auto mt-3 max-w-prose text-base text-stone-600 dark:text-stone-300">{t("empty")}</p>
        </div>
      )}

      <ul className="grid gap-4 md:grid-cols-2">
        {cemeteries.map((cemetery) => {
          const own = graves.filter(({ cemeteryId }) => cemeteryId === cemetery.id);
          return (
            <li key={cemetery.id} className="flex flex-col rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
              <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
                <Link href={`/dashboard/cemeteries/${cemetery.id}`} className="hover:text-teal-800 hover:underline dark:hover:text-teal-300">
                  {cemetery.name}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                {[t(`kinds.${cemetery.kind}`), cemetery.area && t("areaValue", { area: format.number(cemetery.area) })].filter(Boolean).join(" · ")}
              </p>
              {cemetery.address && (
                <p className="mt-2 flex gap-2 text-sm text-stone-600 dark:text-stone-300">
                  <MapPin weight="duotone" className="size-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                  {cemetery.address}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                <span className="text-base font-semibold text-stone-800 dark:text-stone-100">{t("graveCount", { count: own.length })}</span>
                {own.length > 0 && (
                  <Link href={`/dashboard/graves/3d?cemetery=${cemetery.id}`} className="btn min-h-11 gap-2">
                    <Cube weight="duotone" className="size-5" aria-hidden="true" />
                    {t("visit")}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {unmanaged.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">{t("unmanaged")}</h2>
          <ul className="mt-3 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white dark:divide-stone-700 dark:border-stone-700 dark:bg-stone-900">
            {unmanaged.map((name) => (
              <li key={name} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="text-base text-stone-800 dark:text-stone-100">{name}</span>
                {canEdit && (
                  <button type="button" disabled={pending} onClick={() => adopt(name)} className="btn min-h-11 disabled:opacity-60">
                    {t("addThis")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
