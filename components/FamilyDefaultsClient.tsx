"use client";

/**
 * FamilyDefaultsClient — "Đặt làm mặc định" buttons on the personal page.
 * Persists the user's default family via PATCH /api/v1/me preferences.
 */

import { apiClient } from "@/utils/api/client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CheckCircle, CircleNotch, StarFour } from "@phosphor-icons/react";

interface Props {
  familyId: string;
  isDefault: boolean;
}

export default function FamilyDefaultsClient({ familyId, isDefault }: Props) {
  const t = useTranslations("personalHome");
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function setDefault() {
    if (isDefault || saving) return;
    setSaving(true);
    try {
      const res = await apiClient.patch("/api/v1/me", {
        preferences: { default_family_id: familyId },
      });
      if (res.error) throw new Error(res.error.message);
      router.refresh();
    } catch (err) {
      console.error("set default family failed:", err);
    } finally {
      setSaving(false);
    }
  }

  if (isDefault) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/40 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
        <StarFour weight="fill" className="size-3" />
        {t("defaultBadge")}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={setDefault}
      disabled={saving}
      className="inline-flex items-center gap-1 rounded-full border border-stone-200 dark:border-stone-600 px-2.5 py-1 text-[11px] font-semibold text-stone-500 hover:border-teal-400 hover:text-teal-600 disabled:opacity-50 transition-colors dark:text-stone-400 dark:hover:text-teal-400"
    >
      {saving ? (
        <CircleNotch className="size-3 animate-spin" />
      ) : (
        <CheckCircle className="size-3" />
      )}
      {t("setDefault")}
    </button>
  );
}
