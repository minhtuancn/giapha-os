"use client";

import PageFrame from "@/components/PageFrame";
import { PageFailed, PageLoading } from "@/components/PageState";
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
    <DashboardProvider>
      <PageFrame width="list" title={t("title")} description={t("description")}>
          <EventsList
            persons={persons}
            customEvents={customEvents}
            onChanged={loadEvents}
          />
      </PageFrame>

      {/* Modal for member details when clicking an event card */}
      <MemberDetailModal onChanged={loadEvents} />
    </DashboardProvider>
  );
}
