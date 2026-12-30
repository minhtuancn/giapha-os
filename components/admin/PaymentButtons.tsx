"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { decidePayment, setPlan } from "@/app/actions/payments";

function useAct() {
  const t = useTranslations("payments");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const act = (action: () => ReturnType<typeof setPlan>) =>
    start(async () => {
      const result = await action().catch(() => ({ ok: false, error: "failed" }) as const);
      setProblem(result.ok ? "" : t(`errors.${result.error}`));
    });
  return { t, busy, act, notice: problem && <p role="alert" className="w-full text-base text-rose-700 dark:text-rose-300">{problem}</p> };
}

/** The operator looked into the bank account. */
export function Decide({ id }: { id: string }) {
  const { t, busy, act, notice } = useAct();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => act(() => decidePayment(id, true))} className="btn-primary min-h-11 disabled:opacity-60">
        {t("arrived")}
      </button>
      <button type="button" disabled={busy} onClick={() => confirm(t("confirmMissing")) && act(() => decidePayment(id, false))} className="btn min-h-11 disabled:opacity-60">
        {t("missing")}
      </button>
      {notice}
    </div>
  );
}

/** Until when a family has Pro; without a day it has no end. */
export function PlanEnd({ familyId, name, until }: { familyId: string; name: string; until: string }) {
  const { t, busy, act, notice } = useAct();
  const [day, setDay] = useState(until);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="date" value={day} onChange={(event) => setDay(event.target.value)} aria-label={t("proUntil", { name })} className="input-base min-h-11 w-44 text-base" />
      <button type="button" disabled={busy || day === until} onClick={() => act(() => setPlan(familyId, "pro", day || null))} className="btn min-h-11 disabled:opacity-60">
        {t("save")}
      </button>
      <button type="button" disabled={busy} onClick={() => confirm(t("confirmEnd", { name })) && act(() => setPlan(familyId, "free", null))} className="btn min-h-11 disabled:opacity-60">
        {t("endPro")}
      </button>
      {notice}
    </div>
  );
}
