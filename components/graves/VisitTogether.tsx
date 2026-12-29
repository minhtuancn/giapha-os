"use client";

import { UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { RecentVisit } from "@/lib/graves/overview";
import type { Visitor } from "@/lib/graves/visitors";
import RecentVisits from "./RecentVisits";

interface VisitTogetherProps {
  people: Array<Visitor & { label: string }>;
  graveName: (id: string) => string | undefined;
  shown: boolean;
  onShow: (shown: boolean) => void;
  available: boolean;
  recent: RecentVisit[];
  onGrave: (id: string) => void;
}

/** Who of the family is in this cemetery now, whether I am seen, and who came lately. */
export default function VisitTogether({ people, graveName, shown, onShow, available, recent, onGrave }: VisitTogetherProps) {
  const t = useTranslations("graveCare");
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
      <RecentVisits visits={recent} graveName={graveName} onGrave={onGrave} />
    </section>
  );
}
