'use client';

import {WifiSlash} from "@phosphor-icons/react/ssr";
import { useTranslations } from "next-intl";

export default function OfflinePage() {
  const t = useTranslations("public");
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <WifiSlash weight="duotone" className="w-16 h-16 text-amber-600 dark:text-amber-400" />
      <h1 className="text-2xl font-semibold">{t("offlineTitle")}</h1>
      <p className="text-stone-500 dark:text-stone-400">
        {t("offlineDescription")}
      </p>
      <button
        onClick={() => window.location.reload()}
        className="mt-2 px-6 py-2 rounded-lg bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
      >
        {t("retry")}
      </button>
    </div>
  );
}
