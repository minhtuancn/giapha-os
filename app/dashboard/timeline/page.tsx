"use client";

import { withGenerations } from "@/lib/tree/generations";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/utils/api/client";
import TimelineList, { TimelineEvent } from "@/components/TimelineList";
import ActivityFeed from "@/components/ActivityFeed";
import {GitCommit} from "@phosphor-icons/react"
import { useTranslations } from "next-intl";
import type { ActivityFeedItem } from "@/types";
import { readableError } from "@/utils/readableError";

export default function TimelinePage() {
  const t = useTranslations("timeline");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [generations, setGenerations] = useState<number[]>([]);
  const [activityFeed, setActivityFeed] = useState<ActivityFeedItem[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [personsRes, eventsRes, relsRes, activityRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000&order_by=birth_year&order_direction=asc"),
          apiClient.get("/api/v1/events?limit=10000&order_by=event_date&order_direction=asc"),
          apiClient.get("/api/v1/relationships?limit=10000"),
          apiClient.get("/api/v1/activity-feed?limit=30&order_by=created_at&order_direction=desc"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }

        const customEvents = (eventsRes.data as any)?.events || [];
        const relationships = (relsRes.data as any)?.relationships || [];
        const persons: any[] = withGenerations((personsRes.data as any)?.persons || [], relationships);
        const activityData = (activityRes.data as any)?.activities || [];

        // Build timeline events
        const timelineEvents: TimelineEvent[] = [];

        // Births
        for (const p of persons) {
          if (p.birth_year == null) continue;
          timelineEvents.push({
            year: p.birth_year,
            month: p.birth_month ?? undefined,
            day: p.birth_day ?? undefined,
            type: "birth",
            personId: p.id,
            personName: p.full_name,
            detail: t("birthYear"),
            generation: p.generation ?? undefined,
          });
        }

        // Deaths
        for (const p of persons) {
          if (!p.is_deceased || p.death_year == null) continue;
          timelineEvents.push({
            year: p.death_year,
            month: p.death_month ?? undefined,
            day: p.death_day ?? undefined,
            type: "death",
            personId: p.id,
            personName: p.full_name,
            detail: t("deathYear"),
            generation: p.generation ?? undefined,
          });
        }

        // Custom events
        for (const ce of customEvents) {
          if (!ce.event_date) continue;
          const year = new Date(ce.event_date).getFullYear();
          if (!year) continue;
          const d = new Date(ce.event_date);
          timelineEvents.push({
            year,
            month: d.getMonth() + 1,
            day: d.getDate(),
            type: "event",
            personId: ce.person_id ?? undefined,
            title: ce.title || ce.name,
            detail: ce.event_type ?? undefined,
          });
        }

        // Marriages (kết hôn) — từ mối quan hệ hôn nhân có năm bắt đầu
        const personNameMap = new Map(persons.map((p: any) => [p.id, p.full_name]));
        for (const rel of relationships) {
          if ((rel.type !== "marriage" && rel.type !== "spouse") || !rel.marriage_start_year) continue;
          const aName = personNameMap.get(rel.person_a);
          const bName = personNameMap.get(rel.person_b);
          if (!aName || !bName) continue;
          timelineEvents.push({
            year: rel.marriage_start_year,
            type: "marriage",
            personId: rel.person_a,
            title: `${aName} & ${bName}`,
            detail: t("marriageYear"),
            generation: persons.find((p: any) => p.id === rel.person_a)?.generation ?? undefined,
          });
        }

        // Sort by year
        timelineEvents.sort((a, b) => a.year - b.year);

        // Collect generations
        const genSet = new Set(
          persons
            .map((p: any) => p.generation)
            .filter((g: any): g is number => g != null)
        );
        const gens = (Array.from(genSet) as number[]).sort((a, b) => a - b);

        setEvents(timelineEvents);
        setGenerations(gens);
        setActivityFeed(activityData);
      } catch (err) {
        console.error("Error fetching timeline data:", err);
        setError(readableError(err, tCommon("loadFailed")));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router, t, tCommon]);

  if (loading) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
        <div className="max-w-4xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="text-center py-8">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
            <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("loading")}</p>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
        <div className="max-w-4xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
            >
              {t("retry")}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
      <div className="max-w-4xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="title flex items-center gap-2">
            <GitCommit weight="duotone" className="size-6 text-stone-600 dark:text-stone-300" />
            {t("title")}
          </h1>
          <p className="text-stone-500 mt-2 text-sm sm:text-base dark:text-stone-400">
            {t("description")}
          </p>
        </div>

        <TimelineList events={events} generations={generations} />

        {/* Activity Feed */}
        {activityFeed.length > 0 && (
          <div className="mt-12">
            <h2 className="text-xl font-serif font-bold text-stone-700 mb-4 flex items-center gap-2 dark:text-stone-200">
              <span className="w-8 h-px bg-stone-300 rounded-full" />
              {t("recentActivity")}
            </h2>
            <ActivityFeed items={activityFeed} />
          </div>
        )}
      </div>
    </main>
  );
}
