"use client";

import PageFrame from "@/components/PageFrame";
import { PageFailed, PageLoading } from "@/components/PageState";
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
      <PageFrame width="list" title={t("title")} description={t("description")}>
        <PageLoading label={t("loading")} />
      </PageFrame>
    );
  }

  if (error) {
    return (
      <PageFrame width="list" title={t("title")} description={t("description")}>
        <PageFailed message={error} retry={t("retry")} />
      </PageFrame>
    );
  }

  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>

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
    </PageFrame>
  );
}
