"use client";

import { Broom, Flame } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { lightIncense, recordGraveCare } from "@/app/actions/graves";

interface GraveQuickActionsProps {
  graveId: string;
  canEdit: boolean;
  canLightIncense: boolean;
  tributes: number;
}

/** What a visitor does at a grave: light incense, and note that it was cleaned. */
export default function GraveQuickActions({ graveId, canEdit, canLightIncense, tributes }: GraveQuickActionsProps) {
  const t = useTranslations("graveCare");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const run = (action: typeof lightIncense, done: string) =>
    startTransition(async () => {
      const result = await action(graveId).catch(() => ({ ok: false }));
      setMessage({ ok: result.ok, text: result.ok ? done : t("actionFailed") });
      router.refresh();
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canLightIncense && (
          <button type="button" disabled={pending} onClick={() => run(lightIncense, t("incenseLit"))} className="btn-primary min-h-11 gap-1.5 disabled:opacity-60">
            <Flame weight="fill" className="size-4" aria-hidden="true" />
            {t("lightIncense")}
          </button>
        )}
        {canEdit && (
          <button type="button" disabled={pending} onClick={() => run((id) => recordGraveCare(id), t("careRecorded"))} className="btn min-h-11 disabled:opacity-60">
            <Broom weight="duotone" className="size-4" aria-hidden="true" />
            {t("recordCare")}
          </button>
        )}
        {tributes > 0 && <span className="text-sm text-stone-500 dark:text-stone-400">{t("tributeCount", { count: tributes })}</span>}
      </div>
      <p role="status" className={`mt-2 min-h-5 text-sm ${message?.ok === false ? "text-rose-600 dark:text-rose-400" : "text-teal-700 dark:text-teal-300"}`}>
        {message?.text}
      </p>
    </>
  );
}
