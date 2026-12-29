"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";

import {GearSix} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import { getUserPreferences } from "./actions";
import InstallApp from "@/components/InstallApp";
import LinkAccountPerson from "@/components/LinkAccountPerson";
import UserPreferencesForm from "@/components/UserPreferencesForm";
import { readableError } from "@/utils/readableError";
export default function PreferencesPage() {
  const t = useTranslations("preferences");
  const tCommon = useTranslations("common");
  const [loading, setLoading] = useState(true);
  const [persons, setPersons] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [prefs, setPrefs] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch persons and branches in parallel
        const [personsRes, branchesRes, prefsRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=1000&order_by=generation&order_direction=asc"),
          apiClient.get("/api/v1/branches?limit=1000"),
          getUserPreferences(),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (branchesRes.error) {
          throw new Error(branchesRes.error.message || "Failed to fetch branches");
        }

        const personsList = (personsRes.data as any)?.persons || [];
        const branchesList = (branchesRes.data as any)?.branches || [];
        
        // Sort by generation and name (client-side for compatibility)
        personsList.sort((a: any, b: any) => {
          if (a.generation !== b.generation) {
            return (a.generation ?? 999) - (b.generation ?? 999);
          }
          return (a.full_name || "").localeCompare(b.full_name || "");
        });
        
        branchesList.sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));

        setPersons(personsList);
        setBranches(branchesList);
        setPrefs(prefsRes);
      } catch (err) {
        console.error("Error fetching preferences data:", err);
        setError(readableError(err, tCommon("loadFailed")));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [tCommon]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <GearSix weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
            <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("description")}</p>
          </div>
        </div>
        <div className="text-center py-8">
          <div className="inline-block">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          </div>
          <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("loading")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <GearSix weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
          <div>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
            <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("description")}</p>
          </div>
        </div>
        <div className="text-center py-8 bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
          >
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <GearSix weight="duotone" className="size-6 text-amber-600 dark:text-amber-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("description")}</p>
        </div>
      </div>

      <InstallApp />

      <UserPreferencesForm
        persons={persons}
        branches={branches}
        initialPrefs={prefs}
      />

      <LinkAccountPerson />
    </div>
  );
}
