"use client";

import { MapPin, Plus } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { takeSite } from "@/app/actions/sites";
import type { Site } from "@/lib/sites/values";
import { toPlain } from "@/utils/plain";
import SiteForm from "./SiteForm";

interface SharedSitesProps {
  sites: Site[];
  /** How many graves are known in each. */
  counts: Record<string, number>;
  /** Where the family already has an area. */
  taken?: string[];
  /** The visitor's family can have an area here. */
  canTake?: boolean;
  canPropose?: boolean;
}

/** The cemeteries everybody shares, to look at, to take for the family, or to add to. */
export default function SharedSites({ sites, counts, taken = [], canTake = false, canPropose = true }: SharedSitesProps) {
  const t = useTranslations("sites");
  const tCemetery = useTranslations("cemeteries");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const shown = useMemo(() => {
    const words = toPlain(query).split(/\s+/).filter(Boolean);
    return sites.filter(({ name, address }) => words.every((word) => toPlain(`${name} ${address}`).includes(word)));
  }, [sites, query]);

  const take = (id: string) =>
    startTransition(async () => {
      setError(null);
      const result = await takeSite(id).catch(() => ({ ok: false, error: "failed" }) as const);
      if (result.ok) router.push(`/dashboard/cemeteries/${result.id}`);
      else setError(t(`errors.${result.error}`));
    });

  return (
    <section aria-labelledby="shared-sites" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="shared-sites" className="text-lg font-bold text-stone-900 dark:text-stone-100">
            {t("listTitle")}
          </h2>
          <p className="mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{t("listHint")}</p>
        </div>
        {canPropose && !adding && (
          <button type="button" onClick={() => setAdding(true)} className="btn min-h-11 gap-2">
            <Plus weight="bold" className="size-4" aria-hidden="true" />
            {t("addSite")}
          </button>
        )}
      </div>
      {adding && <SiteForm onClose={() => setAdding(false)} />}
      {sites.length > 0 && (
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("search")} placeholder={t("search")} className="input-base min-h-11 w-full text-base sm:max-w-md" />
      )}
      {shown.length === 0 && <p className="text-base text-stone-600 dark:text-stone-300">{t(sites.length ? "noneFound" : "noSites")}</p>}
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {shown.map(({ id, name, address, kind }) => (
          <li key={id} className="flex flex-col rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
            <h3 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              <Link href={`/nghia-trang/${id}`} className="hover:text-teal-800 hover:underline dark:hover:text-teal-300">
                {name}
              </Link>
            </h3>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
              {tCemetery(`kinds.${kind}`)} · {t("graveCount", { count: counts[id] ?? 0 })}
            </p>
            {address && (
              <p className="mt-2 flex gap-2 text-sm text-stone-600 dark:text-stone-300">
                <MapPin weight="duotone" className="size-5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                {address}
              </p>
            )}
            {canTake && (
              <div className="mt-auto pt-4">
                {taken.includes(id) ? (
                  <p className="text-sm font-semibold text-teal-800 dark:text-teal-300">{t("taken")}</p>
                ) : (
                  <button type="button" disabled={pending} onClick={() => take(id)} className="btn min-h-11 disabled:opacity-60">
                    {t("take")}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
