"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiClient } from "@/utils/api/client";
import KinshipFinder from "@/components/KinshipFinder";

export default function KinshipPage() {
  const t = useTranslations("kinship");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [personsRes, relsRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000&order_by=birth_year&order_direction=asc"),
          apiClient.get("/api/v1/relationships?limit=10000"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (relsRes.error) {
          throw new Error(relsRes.error.message || "Failed to fetch relationships");
        }

        setPersons((personsRes.data as any)?.persons || []);
        setRelationships((relsRes.data as any)?.relationships || []);
      } catch (err) {
        console.error("Error fetching kinship data:", err);
        setError((err as Error).message || "Failed to load kinship data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 w-full relative flex flex-col pb-12">
        <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
          <h1 className="title">{t("title")}</h1>
        </div>
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
            <p className="text-sm text-stone-500 mt-3">{t("loading")}</p>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 w-full relative flex flex-col pb-12">
        <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
          <h1 className="title">{t("title")}</h1>
        </div>
        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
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
      <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
        <h1 className="title">{t("title")}</h1>
        <p className="text-stone-500 mt-1 text-sm">
          {t("description")}
        </p>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
        <KinshipFinder
          persons={persons}
          relationships={relationships}
        />
      </main>
    </div>
  );
}
