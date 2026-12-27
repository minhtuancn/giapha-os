"use client";

/**
 * FamilyPlanActions — admin buttons to set a family's plan (free/pro) via
 * the /api/v1/admin/family-plan endpoint.
 */

import { apiClient } from "@/utils/api/client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CircleNotch } from "@phosphor-icons/react";

interface Props {
  familyId: string;
  plan: string;
}

export default function FamilyPlanActions({ familyId, plan }: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);

  async function setPlan(next: "free" | "pro") {
    if (next === plan || saving) return;
    setSaving(next);
    try {
      const res = await apiClient.post("/api/v1/admin/family-plan", {
        family_id: familyId,
        plan: next,
      });
      if (res.error) throw new Error(res.error.message);
      router.refresh();
    } catch (err) {
      console.error("set family plan failed:", err);
    } finally {
      setSaving(null);
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      {(["free", "pro"] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => setPlan(p)}
          disabled={saving !== null}
          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
            plan === p
              ? p === "pro"
                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                : "bg-stone-200 text-stone-600 dark:bg-stone-700 dark:text-stone-300"
              : "text-stone-400 hover:text-stone-600 hover:bg-stone-100 dark:hover:bg-stone-700 dark:hover:text-stone-300"
          }`}
        >
          {saving === p ? (
            <CircleNotch className="size-3 animate-spin" />
          ) : (
            t(`subscription.plans.${p}`)
          )}
        </button>
      ))}
    </span>
  );
}
