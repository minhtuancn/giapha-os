"use client";

import { useTranslations } from "next-intl";
import {Crown, X} from "@phosphor-icons/react"

interface UpgradePromptProps {
  type: "members" | "generations" | "feature";
  max?: number;
  featureName?: string;
  onClose: () => void;
}

export default function UpgradePrompt({ type, max, featureName, onClose }: UpgradePromptProps) {
  const t = useTranslations("pricing");
  const ta = useTranslations("actions");

  const message = type === "members"
    ? t("maxMembers", { max: max ?? 0 })
    : type === "generations"
      ? t("maxGenerations", { max: max ?? 0 })
      : featureName
        ? `${featureName} — ${t("proFeature")}`
        : t("proFeature");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-xl max-w-md w-full p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
        >
          <X className="size-5" />
        </button>
        <div className="text-center space-y-4">
          <div className="size-16 bg-teal-50 dark:bg-teal-900/30 rounded-2xl flex items-center justify-center mx-auto">
            <Crown weight="duotone" className="size-8 text-teal-500" />
          </div>
          <h3 className="text-xl font-bold text-stone-800 dark:text-stone-100">
            {t("upgradeTitle")}
          </h3>
          <p className="text-sm text-stone-500 dark:text-stone-400">{message}</p>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t("upgradeDesc")}</p>
          <button
            onClick={onClose}
            className="mt-2 w-full py-3 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-medium hover:bg-stone-50 dark:hover:bg-stone-700 transition-colors"
          >
            {ta("close")}
          </button>
        </div>
      </div>
    </div>
  );
}
