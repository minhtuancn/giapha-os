"use client";

import { GlobeHemisphereEast } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { linkToSite, shareCemetery } from "@/app/actions/sites";
import { cemeteryKey, type CemeterySummary } from "@/lib/graves/overview";
import type { SiteResult } from "@/lib/sites/server";

export type SiteChoice = { id: string; name: string; address: string };

/** Which shared cemetery the area of the family lies in. */
export default function SharedPlace({ cemetery, sites, canEdit }: { cemetery: CemeterySummary; sites: SiteChoice[]; canEdit: boolean }) {
  const t = useTranslations("sites");
  const router = useRouter();
  const id = useId();
  const [chosen, setChosen] = useState(() => sites.find(({ name }) => cemeteryKey(name) === cemeteryKey(cemetery.name))?.id ?? "");
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const site = sites.find((other) => other.id === cemetery.siteId);

  const run = (action: () => Promise<SiteResult<{ applied?: boolean }>>) =>
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false, error: "failed" }) as const);
      setMessage(result.ok ? { text: t(result.applied === false ? "sent" : "saved"), failed: false } : { text: t(`errors.${result.error}`), failed: true });
      if (result.ok) router.refresh();
    });

  if (!canEdit && !site) return null;
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-bold text-stone-900 dark:text-stone-100">
        <GlobeHemisphereEast weight="duotone" className="size-6 text-teal-700 dark:text-teal-400" aria-hidden="true" />
        {t("shared")}
      </h2>
      {site ? (
        <>
          <p className="mt-2 text-base text-stone-700 dark:text-stone-200">{t("liesIn", { name: site.name })}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/nghia-trang/${site.id}`} className="btn-primary min-h-11">
              {t("open")}
            </Link>
            {canEdit && (
              <button type="button" disabled={pending} onClick={() => run(() => linkToSite(cemetery.id, null))} className="btn min-h-11 disabled:opacity-60">
                {t("unlink")}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-prose text-base text-stone-700 dark:text-stone-200">{t("linkHint")}</p>
          <div className="mt-4 flex flex-wrap items-end gap-2">
            {sites.length > 0 && (
              <>
                <div className="w-full min-w-0 sm:w-96">
                  <label htmlFor={id} className="mb-1 block text-sm font-semibold text-stone-700 dark:text-stone-200">
                    {t("choose")}
                  </label>
                  <select id={id} value={chosen} onChange={(event) => setChosen(event.target.value)} className="input-base min-h-11 w-full text-base">
                    <option value="">{t("chooseNone")}</option>
                    {sites.map(({ id: value, name, address }) => (
                      <option key={value} value={value}>
                        {[name, address].filter(Boolean).join(", ")}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" disabled={pending || !chosen} onClick={() => run(() => linkToSite(cemetery.id, chosen))} className="btn-primary min-h-11 disabled:opacity-60">
                  {t("link")}
                </button>
              </>
            )}
            <button type="button" disabled={pending} onClick={() => run(() => shareCemetery(cemetery.id))} className="btn min-h-11 disabled:opacity-60">
              {t("share")}
            </button>
          </div>
        </>
      )}
      {message && (
        <p role={message.failed ? "alert" : "status"} className={`mt-3 text-base ${message.failed ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
