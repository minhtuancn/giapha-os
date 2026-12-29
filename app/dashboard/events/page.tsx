"use client";

import { useLoad } from "@/hooks/useLoad";
import { useCallback, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { DashboardProvider } from "@/components/DashboardContext";
import EventsList from "@/components/EventsList";
import MemberDetailModal from "@/components/MemberDetailModal";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

export default function EventsPage() {
  const t = useTranslations("eventsPage");
  const tCommon = useTranslations("common");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [customEvents, setCustomEvents] = useState<any[]>([]);

  const loadEvents = useCallback(async () => {
    try {
      const [personsRes, eventsRes] = await Promise.all([
        apiClient.get("/api/v1/persons?limit=10000"),
        apiClient.get("/api/v1/events?limit=10000"),
      ]);

      if (personsRes.error) {
        throw new Error(personsRes.error.message || "Failed to fetch persons");
      }
      if (eventsRes.error) {
        throw new Error(eventsRes.error.message || "Failed to fetch events");
      }

      setPersons((personsRes.data as any)?.persons || []);
      setCustomEvents((eventsRes.data as any)?.events || []);
    } catch (err) {
      console.error("Error fetching events data:", err);
      setError(readableError(err, tCommon("loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [tCommon]);

  useLoad(loadEvents);

  if (loading) {
    return (
      <DashboardProvider>
        <div className="flex-1 w-full relative flex flex-col pb-12">
          <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
            <h1 className="title">{t("title")}</h1>
          </div>
          <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
              <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("loading")}</p>
            </div>
          </main>
        </div>
      </DashboardProvider>
    );
  }

  if (error) {
    return (
      <DashboardProvider>
        <div className="flex-1 w-full relative flex flex-col pb-12">
          <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
            <h1 className="title">{t("title")}</h1>
          </div>
          <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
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
      </DashboardProvider>
    );
  }

  return (
    <DashboardProvider>
      <div className="flex-1 w-full relative flex flex-col pb-12">
        <div className="w-full relative z-20 py-6 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto">
          <h1 className="title">{t("title")}</h1>
          <p className="text-stone-500 mt-1 text-sm dark:text-stone-400">
            {t("description")}
          </p>
        </div>

        <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1">
          <EventsList
            persons={persons}
            customEvents={customEvents}
            onChanged={loadEvents}
          />
        </main>
      </div>

      {/* Modal for member details when clicking an event card */}
      <MemberDetailModal onChanged={loadEvents} />
    </DashboardProvider>
  );
}
