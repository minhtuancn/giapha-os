"use client";

import { Sparkle } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { Facts } from "@/lib/stats/insight";
import { apiClient } from "@/utils/api/client";

/** The assistant's reading of the numbers shown. Only numbers are sent; an answer stays only while they do. */
export default function Insight({ facts }: { facts: Facts }) {
  const t = useTranslations("stats.insight");
  const locale = useLocale();
  const asked = JSON.stringify(facts);
  const [answer, setAnswer] = useState<{ asked: string; text?: string; failed?: string } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const shown = answer?.asked === asked ? answer : null;

  const ask = async () => {
    setWaiting(true);
    const { data, error } = await apiClient.post("/api/v1/ai/insight", { facts, locale });
    setWaiting(false);
    const text = (data as { text?: string } | null)?.text;
    const code = error?.code;
    setAnswer(text ? { asked, text } : { asked, failed: t(code === "AI_NOT_CONFIGURED" ? "notSetUp" : code === "QUOTA" ? "quota" : code === "RATE_LIMITED" ? "tooFast" : "failed") });
  };

  return (
    <section aria-label={t("title")} className="rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-5 dark:border-teal-800 dark:bg-teal-900/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("title")}</h2>
          <p className="text-sm text-stone-700 dark:text-stone-200">{t("note")}</p>
        </div>
        {!shown?.text && (
          <button type="button" onClick={ask} disabled={waiting || facts.total === 0} className="btn-primary min-h-11 gap-2 disabled:opacity-50">
            <Sparkle weight="duotone" className="size-5" aria-hidden="true" />
            {waiting ? t("waiting") : t("ask")}
          </button>
        )}
      </div>
      <div aria-live="polite">
        {shown?.text && <p className="mt-3 max-w-prose whitespace-pre-line text-base leading-relaxed text-stone-800 dark:text-stone-100">{shown.text}</p>}
        {shown?.failed && <p className="mt-3 text-base text-rose-700 dark:text-rose-300">{shown.failed}</p>}
      </div>
    </section>
  );
}
