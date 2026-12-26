"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { Cross, MapPin, UsersThree } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

interface GraveRow {
  id: string;
  person_id: string;
  full_name?: string | null;
  is_deceased?: boolean | null;
  death_year?: number | null;
  cemetery_name?: string | null;
  cemetery_address?: string | null;
  gps_lat?: number | null;
  gps_lng?: number | null;
  is_prepared?: boolean | null;
  grave_status?: string | null;
}

export default function GravesListClient() {
  const t = useTranslations("graves");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [graves, setGraves] = useState<GraveRow[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await apiClient.get("/api/v1/graves?limit=1000");
        if (res.error) throw new Error(res.error.message || "Failed to fetch graves");
        if (!cancelled) setGraves(((res.data as any)?.graves || []) as GraveRow[]);
      } catch (err) {
        if (!cancelled) setError((err as Error).message || "Failed to load graves");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = graves.filter((g) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      (g.full_name || "").toLowerCase().includes(q) ||
      (g.cemetery_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-stone-100 border border-stone-200 text-stone-600">
            <Cross weight="duotone" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("cemeteryMapDescription")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 px-3 py-2 shadow-sm">
          <UsersThree weight="duotone" className="size-4 text-stone-500" />
          <span className="text-xs font-bold uppercase tracking-widest text-stone-400">{t("memberLabel")}</span>
          <span className="text-lg font-bold text-stone-700 dark:text-stone-200">{graves.length}</span>
        </div>
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("cemeteryNamePlaceholder")}
        className="w-full rounded-xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 px-3 py-2.5 text-sm text-stone-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
      />

      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">{t("mapLoading")}</p>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4">
          <p className="text-sm text-rose-700">{error}</p>
          <button onClick={() => window.location.reload()} className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700">
            {t("retry")}
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
              {query ? t("noGpsGraves") : t("noRecord")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((g) => (
                <a
                  key={g.id}
                  href={`/dashboard/members/${g.person_id}`}
                  className="bg-white/80 dark:bg-stone-800/80 rounded-xl p-4 border border-stone-200/60 dark:border-stone-700/60 hover:border-teal-300 hover:shadow-md transition-all group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                        {g.full_name || t("unknownName")}
                      </p>
                      <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {g.death_year ? t("deathYear", { year: g.death_year }) : ""}
                        {g.is_prepared ? ` · ${t("prepared")}` : ""}
                      </p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${g.is_deceased ? "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-300" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"}`}>
                      {g.is_deceased ? t("deceased") : t("living")}
                    </span>
                  </div>
                  <div className="mt-3 flex items-start gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <MapPin weight="duotone" className="size-3.5 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{g.cemetery_name || g.cemetery_address || t("unknownCemetery")}</span>
                  </div>
                  {(g.gps_lat != null || g.gps_lng != null) && (
                    <p className="text-[10px] text-teal-600 dark:text-teal-400 mt-2 font-medium">
                      {t("viewOnMap", { coordinates: `${Number(g.gps_lat).toFixed(5)}, ${Number(g.gps_lng).toFixed(5)}` })} →
                    </p>
                  )}
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
