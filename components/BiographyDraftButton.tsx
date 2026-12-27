"use client";

import { apiClient } from "@/utils/api/client";
import { Sparkle } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

/** Asks the family's AI for a biography draft. The editor reviews it before saving. */
export default function BiographyDraftButton({
  personId,
  onDraft,
}: {
  personId: string;
  onDraft: (text: string) => void;
}) {
  const t = useTranslations("dashboardWorkflow.memberForm");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function draft() {
    setBusy(true);
    setError(null);
    const res = await apiClient.post<{ biography: string }>("/api/v1/ai/biography", { personId, locale });
    setBusy(false);
    if (res.data?.biography) onDraft(res.data.biography);
    else setError(t(res.error?.code === "AI_NOT_CONFIGURED" ? "biographyDraftNoAi" : "biographyDraftError"));
  }

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={draft}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-100 disabled:opacity-60 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-200"
      >
        <Sparkle weight="duotone" className="size-4" />
        {t(busy ? "biographyDrafting" : "biographyDraft")}
      </button>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("biographyDraftHint")}</p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}
