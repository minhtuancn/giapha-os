"use client";

import { Baby, Tree } from "@phosphor-icons/react/ssr";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";
import LineageManager from "@/components/LineageManager";
import { readableError } from "@/utils/readableError";

export default function LineagePage() {
  const t = useTranslations("lineage");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch persons and relationships
        const [meRes, personsRes, relsRes] = await Promise.all([
          apiClient.get("/api/v1/me"),
          apiClient.get("/api/v1/persons?limit=10000&order_by=birth_year&order_direction=asc"),
          apiClient.get("/api/v1/relationships?limit=10000"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (relsRes.error) {
          throw new Error(relsRes.error.message || "Failed to fetch relationships");
        }

        setCanEdit(Boolean((meRes.data as any)?.permissions?.canManageLineage));
        setPersons((personsRes.data as any)?.persons || []);
        setRelationships((relsRes.data as any)?.relationships || []);
      } catch (err) {
        console.error("Error fetching lineage data:", err);
        setError(readableError(err, tCommon("loadFailed")));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router, t, tCommon]);

  if (loading) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
        <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="mb-8">
            <h1 className="title">{t("title")}</h1>
          </div>
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
            <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("loading")}</p>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
        <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="mb-8">
            <h1 className="title">{t("title")}</h1>
          </div>
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
            >
              {t("retry")}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
      <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="title">{t("title")}</h1>
          <p className="text-stone-500 dark:text-stone-400 mt-2 text-sm sm:text-base max-w-2xl">
            {t("description")}
          </p>
        </div>

        {/* Info cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl p-5 border border-stone-200/60 dark:border-stone-700/60 shadow-sm">
            <div className="flex items-start gap-3">
              <Tree weight="duotone" className="size-7 shrink-0 text-teal-600 dark:text-teal-400" />
              <div>
                <h3 className="font-bold text-stone-800 text-sm mb-1 dark:text-stone-100">
                  {t("generation.title")}
                </h3>
                <p className="text-stone-500 dark:text-stone-400 text-xs leading-relaxed">
                  {t("generation.description")}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl p-5 border border-stone-200/60 dark:border-stone-700/60 shadow-sm">
            <div className="flex items-start gap-3">
              <Baby weight="duotone" className="size-7 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="font-bold text-stone-800 text-sm mb-1 dark:text-stone-100">
                  {t("birthOrder.title")}
                </h3>
                <p className="text-stone-500 dark:text-stone-400 text-xs leading-relaxed">
                  {t("birthOrder.description")}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Manager */}
        <div className="bg-white/80 dark:bg-stone-800/80 rounded-2xl border border-stone-200/60 dark:border-stone-700/60 shadow-sm p-5 sm:p-8">
          <LineageManager
            canEdit={canEdit}
            persons={persons}
            relationships={relationships}
          />
        </div>
      </div>
    </main>
  );
}
