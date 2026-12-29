"use client";

import { Flame } from "@phosphor-icons/react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/useClientValue";
import type { RecentVisit } from "@/lib/graves/overview";

const KINDS = ["incense", "candle", "flower", "condolence"] as const;

interface RecentVisitsProps {
  visits: RecentVisit[];
  graveName: (id: string) => string | undefined;
  onGrave: (id: string) => void;
  open?: boolean;
}

/** Who paid respects lately, and at which grave. */
export default function RecentVisits({ visits, graveName, onGrave, open }: RecentVisitsProps) {
  const t = useTranslations("graveCare");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  // The server reads another clock, so the browser alone says how long ago.
  const hydrated = useHydrated();
  if (!visits.length) return null;
  return (
    <details open={open} className="mt-2 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium text-teal-700 dark:text-teal-300">{t("recentVisits")}</summary>
      <ul className="space-y-1">
        {visits.map((visit) => (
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
  );
}
