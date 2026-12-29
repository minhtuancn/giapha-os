"use client";

import { StoredIcon } from "@/components/icons";
import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { GitBranch, UsersThree, Crown } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface BranchRow {
  id: string;
  name: string;
  description?: string | null;
  root_person_id?: string | null;
  color?: string | null;
  icon?: string | null;
}

interface PersonRow {
  id: string;
  full_name: string;
  branch_id?: string | null;
}

export default function BranchesListClient() {
  const t = useTranslations("branches");
  const tCommon = useTranslations("common");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [personMap, setPersonMap] = useState<Map<string, PersonRow>>(new Map());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [branchRes, personsRes] = await Promise.all([
          apiClient.get("/api/v1/branches?limit=1000"),
          apiClient.get("/api/v1/persons?limit=10000"),
        ]);
        if (branchRes.error) throw new Error(branchRes.error.message || "Failed to fetch branches");
        if (personsRes.error) throw new Error(personsRes.error.message || "Failed to fetch persons");
        const branchList = ((branchRes.data as any)?.branches || []) as BranchRow[];
        const persons = ((personsRes.data as any)?.persons || []) as PersonRow[];
        if (!cancelled) {
          setBranches(branchList);
          setPersonMap(new Map(persons.map((p) => [p.id, p])));
        }
      } catch (err) {
        if (!cancelled) setError(readableError(err, tCommon("loadFailed")));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [tCommon]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 dark:bg-teal-900/30 dark:border-teal-800 dark:text-teal-400">
            <GitBranch weight="duotone" className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("description")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 px-3 py-2 shadow-sm">
          <GitBranch weight="duotone" className="size-4 text-teal-600 dark:text-teal-400" />
          <span className="text-lg font-bold text-stone-700 dark:text-stone-200">{branches.length}</span>
        </div>
      </div>

      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">…</p>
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
          {branches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
              {t("empty")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {branches.map((b) => {
                const count = Array.from(personMap.values()).filter((p) => p.branch_id === b.id).length;
                const root = b.root_person_id ? personMap.get(b.root_person_id) : undefined;
                return (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="size-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                        style={{ backgroundColor: (b.color || "#0d9488") + "1a", color: b.color || "#0d9488" }}
                      >
                        <StoredIcon icon={b.icon || "🌿"} className="size-6" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-bold text-stone-800 dark:text-stone-100 truncate">{b.name}</h2>
                        {root && (
                          <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1 mt-0.5">
                            <Crown weight="duotone" className="size-3 text-amber-500" />
                            {t("leader")}: {root.full_name}
                          </p>
                        )}
                      </div>
                    </div>
                    {b.description && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 line-clamp-2">{b.description}</p>
                    )}
                    <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300">
                      <UsersThree weight="duotone" className="size-3.5 text-teal-600 dark:text-teal-400" />
                      {count}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
