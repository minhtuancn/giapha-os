"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import CemeteryMapWrapper from "@/components/CemeteryMapWrapper";
import type { GraveStatus } from "@/types";
import type { GraveMapPoint } from "@/components/CemeteryMapView";
import { useTranslations } from "next-intl";

const STATUS_DOT: Record<GraveStatus, string> = {
  no_grave:     "bg-red-500",
  has_grave:    "bg-green-500",
  grave_moved:  "bg-orange-500",
  cremated_urn: "bg-blue-500",
  unknown:      "bg-stone-400",
};

export default function CemeteryMapPage() {
  const t = useTranslations("graves");
  const tCommon = useTranslations("common");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [graves, setGraves] = useState<GraveMapPoint[]>([]);
  const [byCemetery, setByCemetery] = useState<Record<string, GraveMapPoint[]>>({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await apiClient.get("/api/v1/graves?with_gps=true&limit=10000");

        if (response.error) {
          throw new Error(response.error.message || "Failed to fetch graves");
        }

        const gravesList = (response.data as any)?.graves || [];
        
        // Group by cemetery
        const grouped: Record<string, GraveMapPoint[]> = gravesList.reduce((acc: Record<string, GraveMapPoint[]>, g: GraveMapPoint) => {
          const key = g.cemetery_name ?? t("unknownCemetery");
          (acc[key] ??= []).push(g);
          return acc;
        }, {});

        setGraves(gravesList);
        setByCemetery(grouped);
      } catch (err) {
        console.error("Error fetching graves:", err);
        setError((err as Error).message || t("loadMapFailed"));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [t]);

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-64px)] gap-4 p-4 overflow-hidden items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">{t("mapLoading")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[calc(100vh-64px)] gap-4 p-4 overflow-hidden items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
          >
            {tCommon("retry")}
          </button>
        </div>
      </div>
    );
  }

  const statuses: GraveStatus[] = ["has_grave", "no_grave", "grave_moved", "cremated_urn", "unknown"];
  const statusLabels: Record<GraveStatus, string> = {
    no_grave: t("status.noGrave"),
    has_grave: t("status.hasGrave"),
    grave_moved: t("status.graveMoved"),
    cremated_urn: t("status.crematedUrn"),
    unknown: t("status.unknown"),
  };

  return (
    <div className="flex flex-col md:flex-row md:h-[calc(100vh-64px)] gap-4 p-4 md:overflow-hidden">
      {/* Sidebar */}
      <aside className="max-h-64 w-full md:max-h-none md:w-72 md:shrink-0 flex flex-col bg-white dark:bg-stone-800 rounded-2xl shadow-sm border border-stone-200/60 dark:border-stone-700/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100 bg-stone-50/50">
          <h2 className="text-sm font-semibold text-stone-700 dark:text-stone-200">🪦 {t("mapSidebarTitle")}</h2>
          <p className="text-xs text-stone-400 mt-0.5">{t("gpsGraveCount", { count: graves.length })}</p>
        </div>

        {/* Legend */}
        <div className="px-4 py-3 border-b border-stone-100 flex flex-wrap gap-x-4 gap-y-1.5">
          {statuses.map((s) => (
            <span key={s} className="flex items-center gap-1.5 text-xs text-stone-600">
              <span className={`w-2.5 h-2.5 rounded-full ${STATUS_DOT[s]}`} />
              {statusLabels[s]}
            </span>
          ))}
        </div>

        {/* Grave list by cemetery */}
        <div className="flex-1 overflow-y-auto">
          {Object.entries(byCemetery).map(([cemetery, list]) => (
            <div key={cemetery}>
              <div className="px-4 py-2 bg-amber-50 border-b border-amber-100 sticky top-0">
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider truncate">
                  {cemetery} ({list.length})
                </p>
              </div>
              <ul className="divide-y divide-stone-100">
                {list.map((g) => (
                  <li key={g.id} className="px-4 py-2.5 flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[g.grave_status]}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-800 truncate">
                        {g.persons?.full_name ?? tCommon("unknown")}
                      </p>
                      {g.persons?.death_year && (
                        <p className="text-xs text-stone-400">{t("deathYear", { year: g.persons.death_year })}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {graves.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-stone-400 italic">
              <p>{t("noGpsGraves")}</p>
              <p className="mt-1 text-xs">{t("gpsEntryHint")}</p>
            </div>
          )}
        </div>
      </aside>

      {/* Map */}
      <main className="flex-1 min-w-0 flex flex-col">
        <div className="mb-3">
          <h1 className="text-xl font-bold text-stone-800">🗺️ {t("cemeteryMapTitle")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("cemeteryMapDescription")}
          </p>
        </div>
        <div className="h-[60vh] md:h-auto md:flex-1 md:min-h-0">
          <CemeteryMapWrapper graves={graves} />
        </div>
      </main>
    </div>
  );
}
