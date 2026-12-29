"use client";

import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon, UserPlus, Camera, MapPin, GitCommit, Flag, Note } from "@phosphor-icons/react";

interface FeedActivity {
  id: string;
  activity_type?: string;
  actor_user_id?: string | null;
  subject_person_id?: string | null;
  related_id?: string | null;
  related_type?: string | null;
  message?: string | null;
  person_name?: string | null;
  is_public?: boolean;
  created_at: string;
}

interface FamilyActivityFeedProps {
  /** Family ids the current user belongs to, in display order. */
  familyIds: string[];
  familyNames: Record<string, string>;
}

function iconFor(type: string | undefined): Icon {
  switch (type) {
    case "member.added": return UserPlus;
    case "photo.added": return Camera;
    case "grave.updated": return MapPin;
    case "event.added": return Flag;
    case "story.added": return Note;
    default: return GitCommit;
  }
}

/**
 * FamilyActivityFeed — aggregated social feed across the caller families.
 * Each family is fetched through the tenant-scoped activity-feed API, then
 * merged newest-first. Privacy is enforced server-side per family.
 */
export default function FamilyActivityFeed({ familyIds, familyNames }: FamilyActivityFeedProps) {
  const t = useTranslations("dashboardHome");
  const [items, setItems] = useState<Array<FeedActivity & { familyName?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all: Array<FeedActivity & { familyName?: string }> = [];
      for (const familyId of familyIds) {
        try {
          const res = await customFetch(`/api/v1/activity-feed?limit=10`, {
            credentials: "include",
            headers: { "x-family-id": familyId },
          });
          if (res.ok) {
            const data = (await res.json()) as { activities: FeedActivity[] };
            for (const a of data.activities ?? []) {
              all.push({ ...a, familyName: familyNames[familyId] });
            }
          }
        } catch {
          // Skip families that fail — non-fatal.
        }
      }
      if (!cancelled) {
        all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setItems(all.slice(0, 12));
        setNow(Date.now());
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [familyIds, familyNames]);

  const timeAgo = (iso: string) => {
    const diff = now - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t("justNow");
    if (mins < 60) return t("minutesAgo", { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t("hoursAgo", { count: hours });
    const days = Math.floor(hours / 24);
    return t("daysAgo", { count: days });
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 shadow-sm animate-pulse space-y-3">
        <div className="h-4 w-28 bg-stone-200 dark:bg-stone-700 rounded" />
        <div className="h-10 bg-stone-100 dark:bg-stone-800 rounded-xl" />
        <div className="h-10 bg-stone-100 dark:bg-stone-800 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 shadow-sm">
      <h2 className="text-sm font-bold uppercase tracking-widest text-stone-500 dark:text-stone-400 mb-4">
        {t("activityFeed")}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 py-4 text-center">{t("noActivity")}</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item) => {
            const IconCmp = iconFor(item.activity_type);
            return (
              <li key={item.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-stone-50 dark:hover:bg-stone-700/40 transition-colors">
                <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-300 shrink-0">
                  <IconCmp weight="duotone" className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-stone-700 dark:text-stone-200 line-clamp-2">
                    {item.message || t("activityDefault")}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-2">
                    <span>{item.familyName}</span>
                    <span>·</span>
                    <span>{timeAgo(item.created_at)}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
