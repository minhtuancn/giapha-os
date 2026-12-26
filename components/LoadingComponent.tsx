"use client";

import {CircleNotch} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";

export default function LoadingComponent() {
  const t = useTranslations("loadingComponent");
  return (
    <main className="max-w-5xl mx-auto flex-1 overflow-auto bg-stone-50/50 flex flex-col items-center justify-center p-4 dark:bg-stone-800/60">
      <div className="flex flex-col items-center justify-center space-y-4">
        <div className="relative">
          <div className="absolute inset-0 bg-teal-200/50 rounded-full blur-xl animate-pulse dark:bg-teal-900/50"></div>
          <div className="relative bg-white dark:bg-stone-800 p-4 rounded-2xl shadow-sm border border-stone-100 dark:border-stone-700">
            <CircleNotch aria-hidden="true" className="size-8 text-teal-600 animate-spin dark:text-teal-400" />
          </div>
        </div>
        <p role="status" aria-label={t("familyData")} aria-live="polite" className="text-stone-500 dark:text-stone-400 font-medium animate-pulse">
          {t("familyData")}
        </p>
      </div>
    </main>
  );
}
