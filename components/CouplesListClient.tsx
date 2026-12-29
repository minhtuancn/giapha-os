"use client";

import { useEffect, useState } from "react";
import { toPlain } from "@/utils/plain";
import { apiClient } from "@/utils/api/client";
import { Heart, UsersThree, MagnifyingGlass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface CoupleCard {
  id: string;
  personAId: string;
  personBId: string;
  personAName: string;
  personBName: string;
  marriageYear: number | null;
  marriageOrder: number | null;
}

interface PersonRow {
  id: string;
  full_name: string;
  gender?: string;
  birth_year?: number | null;
  is_deceased?: boolean;
}

interface RelRow {
  id?: string;
  type: string;
  person_a: string;
  person_b: string;
  marriage_start_year?: number | null;
  marriage_order?: number | null;
}

export default function CouplesListClient() {
  const t = useTranslations("couples");
  const tCommon = useTranslations("common");
  const ts = useTranslations("stats");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [couples, setCouples] = useState<CoupleCard[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [personsRes, relsRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000"),
          apiClient.get("/api/v1/relationships?limit=10000"),
        ]);
        if (personsRes.error) throw new Error(personsRes.error.message || "Failed to fetch persons");
        if (relsRes.error) throw new Error(relsRes.error.message || "Failed to fetch relationships");

        const persons = ((personsRes.data as any)?.persons || []) as PersonRow[];
        const relationships = ((relsRes.data as any)?.relationships || []) as RelRow[];
        const nameMap = new Map(persons.map((p) => [p.id, p.full_name]));

        const pairSet = new Set<string>();
        const list: CoupleCard[] = [];
        relationships
          .filter((r) => r.type === "marriage" || r.type === "spouse")
          .forEach((r) => {
            const key = [r.person_a, r.person_b].sort().join("|");
            if (pairSet.has(key)) return;
            pairSet.add(key);
            list.push({
              id: r.id || key,
              personAId: r.person_a,
              personBId: r.person_b,
              personAName: nameMap.get(r.person_a) ?? "?",
              personBName: nameMap.get(r.person_b) ?? "?",
              marriageYear: r.marriage_start_year ?? null,
              marriageOrder: r.marriage_order ?? null,
            });
          });
        list.sort((a, b) => (a.marriageYear ?? 9999) - (b.marriageYear ?? 9999));
        if (!cancelled) setCouples(list);
      } catch (err) {
        if (!cancelled) setError(readableError(err, tCommon("loadFailed")));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [tCommon]);

  const filtered = couples.filter((c) => {
    if (!query.trim()) return true;
    const q = toPlain(query).trim();
    return toPlain(c.personAName).includes(q) || toPlain(c.personBName).includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-400">
            <Heart weight="duotone" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("description")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 px-3 py-2 shadow-sm">
          <UsersThree weight="duotone" className="size-4 text-rose-500" />
          <span className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400">{ts("coupleCount")}</span>
          <span className="text-lg font-bold text-rose-600 dark:text-rose-400">{couples.length}</span>
        </div>
      </div>

      <div className="relative">
        <MagnifyingGlass weight="duotone" className="size-4 text-stone-500 dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="w-full rounded-xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 pl-9 pr-3 py-2.5 text-sm text-stone-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
        />
      </div>

      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("loading")}</p>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          <button onClick={() => window.location.reload()} className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700">
            {t("retry")}
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
              {query ? t("noSearchResults") : t("empty")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map((c) => (
                <a
                  key={c.id}
                  href={`/dashboard/couples/${encodeURIComponent(c.personAId)}_${encodeURIComponent(c.personBId)}`}
                  className="bg-white/80 dark:bg-stone-800/80 rounded-xl p-4 border border-stone-200/60 dark:border-stone-700/60 hover:border-rose-300 hover:shadow-md transition-all group dark:hover:border-rose-800"
                >
                  <div className="flex items-center gap-2">
                    <Heart weight="duotone" className="size-5 shrink-0 text-rose-500" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                        {c.personAName} &amp; {c.personBName}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {c.marriageYear ? `${ts("weddingYear")}: ${c.marriageYear}` : ts("weddingUnknown")}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-teal-600 dark:text-teal-400 mt-2 font-medium group-hover:translate-x-0.5 transition-transform">
                    {ts("viewCoupleTree")} →
                  </p>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
