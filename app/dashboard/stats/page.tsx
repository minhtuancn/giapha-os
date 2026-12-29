"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import FamilyStats from "@/components/FamilyStats";
import Link from "next/link";
import { BookOpenText } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

export default function StatsPage() {
  const t = useTranslations("stats");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [familyName, setFamilyName] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [personsRes, relsRes, familiesRes, branchesRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000"),
          apiClient.get("/api/v1/relationships?limit=10000"),
          apiClient.get("/api/v1/families"),
          apiClient.get("/api/v1/branches"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (relsRes.error) {
          throw new Error(relsRes.error.message || "Failed to fetch relationships");
        }

        const personsList = (personsRes.data as any)?.persons || [];
        const relsList = (relsRes.data as any)?.relationships || [];
        const families = ((familiesRes.data as any)?.families ?? []) as { id: string; name: string }[];
        const activeId = localStorage.getItem("current_family_id");
        const familyNameValue = (families.find((f) => f.id === activeId) ?? families[0])?.name ?? "";
        const branchesList = (branchesRes.data as any)?.branches || [];

        setPersons(personsList);
        setRelationships(relsList);
        setBranches(branchesList);
        setFamilyName(familyNameValue);
      } catch (err) {
        console.error("Error fetching stats data:", err);
        setError(readableError(err, t("loadFailed")));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [t]);

  if (loading) {
    return (
      <div className="flex-1 w-full relative flex flex-col pb-12">
        <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <h1 className="title">{t("title")}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("description")}</p>
        </div>
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">{t("loading")}</p>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 w-full relative flex flex-col pb-12">
        <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <h1 className="title">{t("title")}</h1>
        </div>
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
            >
              {t("retry")}
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full relative flex flex-col pb-12">
      <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="title">{t("title")}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("description")}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 px-3 py-2 shadow-sm">
          <span className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400">{familyName}</span>
        </div>
        <Link href="/dashboard/publish" className="btn-secondary min-h-11">
          <BookOpenText weight="duotone" className="size-5" />
          {t("publish")}
        </Link>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 space-y-6">
        <FamilyStats
          persons={persons}
          relationships={relationships}
          branches={branches}
        />
      </main>
    </div>
  );
}
