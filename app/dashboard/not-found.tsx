"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

export default function DashboardNotFound() {
  const t = useTranslations("errors.dashboardNotFound");
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="text-center space-y-4 px-4">
        <h1 className="text-6xl font-bold text-stone-300 dark:text-stone-600">404</h1>
        <h2 className="text-xl font-semibold text-stone-700 dark:text-stone-300">
          {t("title")}
        </h2>
        <p className="text-stone-500 dark:text-stone-400">
          {t("description")}
        </p>
        <Link
          href="/dashboard"
          className="inline-block mt-4 px-6 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
        >
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
