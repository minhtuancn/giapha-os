"use client";

import { Flame, UsersThree } from "@phosphor-icons/react";
import { useHydrated } from "@/hooks/useClientValue";
import { useFormatter, useNow, useTranslations } from "next-intl";
import type { RecentVisit } from "@/lib/graves/overview";
import type { Visitor } from "@/lib/graves/visitors";

interface VisitTogetherProps {
  people: Array<Visitor & { label: string }>;
  graveName: (id: string) => string | undefined;
  shown: boolean;
  onShow: (shown: boolean) => void;
  available: boolean;
  recent: RecentVisit[];
  onGrave: (id: string) => void;
}

const KINDS = ["incense", "candle", "flower", "condolence"] as const;

/** Who of the family is in this cemetery now, whether I am seen, and who came lately. */
export default function VisitTogether({ people, graveName, shown, onShow, available, recent, onGrave }: VisitTogetherProps) {
  const t = useTranslations("graveCare");
  const format = useFormatter();
  // The server reads another clock, so the browser alone says how long ago.
  const hydrated = useHydrated();
  const now = useNow({ updateInterval: 60_000 });
  return (
    <section aria-labelledby="visit-together" className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
      <h2 id="visit-together" className="flex items-center gap-2 font-semibold text-stone-800 dark:text-stone-100">
        <UsersThree weight="duotone" className="size-5 text-teal-700 dark:text-teal-300" aria-hidden="true" />
        {t("together")}
      </h2>
      <label className="mt-2 flex min-h-11 items-center gap-3 text-sm text-stone-700 dark:text-stone-200">
        <input type="checkbox" checked={shown} onChange={(event) => onShow(event.target.checked)} className="size-5 shrink-0 accent-teal-600" />
        {t("showMe")}
      </label>
      <div aria-live="polite" className="text-sm text-stone-600 dark:text-stone-300">
        {!available ? (
          <p>{t("togetherUnavailable")}</p>
        ) : people.length ? (
          <ul className="space-y-1">
            {people.map(({ id, label, lit }) => (
              <li key={id} className="flex items-start gap-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>{lit && graveName(lit) ? t("visitorLit", { name: label, grave: graveName(lit)! }) : label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{t("nobodyHere")}</p>
        )}
      </div>
      {recent.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-teal-700 dark:text-teal-300">{t("recentVisits")}</summary>
          <ul className="space-y-1">
            {recent.map((visit) => (
              <li key={visit.id}>
                <button type="button" onClick={() => onGrave(visit.graveId)} className="flex min-h-11 w-full items-center gap-2 text-left text-stone-700 dark:text-stone-200">
                  <Flame weight="duotone" className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    {t(`visit_${KINDS.find((kind) => kind === visit.kind) ?? "incense"}`, { name: visit.visitor || t("visitorUnnamed"), grave: graveName(visit.graveId) ?? "" })}
                    <span className="block text-xs text-stone-600 dark:text-stone-300">{hydrated && format.relativeTime(new Date(visit.at), now)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
