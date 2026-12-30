"use client";

import { Broom } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { recordGraveCare } from "@/app/actions/graves";

/** Notes that somebody cleaned the grave today. */
export default function GraveQuickActions({ graveId }: { graveId: string }) {
  const t = useTranslations("graveCare");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const record = () =>
    startTransition(async () => {
      const { ok } = await recordGraveCare(graveId).catch(() => ({ ok: false }));
      setMessage({ ok, text: t(ok ? "careRecorded" : "actionFailed") });
      router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending} onClick={record} className="btn min-h-11 gap-2 disabled:opacity-60">
        <Broom weight="duotone" className="size-5" aria-hidden="true" />
        {t("recordCare")}
      </button>
      <p role="status" className={`text-base ${message?.ok === false ? "text-rose-700 dark:text-rose-300" : "text-teal-800 dark:text-teal-300"}`}>
        {message?.text}
      </p>
    </div>
  );
}
