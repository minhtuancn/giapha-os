import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { FamilyOption, Suggestion } from "@/components/social/Composer";
import NewsFeed from "@/components/social/NewsFeed";
import type { FamilyOverview } from "@/lib/dashboard/overview";
import { onThisDay } from "@/lib/dashboard/onThisDay";
import { repliesFor } from "@/lib/events/replies";
import { feedPage } from "@/lib/feed/page";
import type { Reader } from "@/lib/feed/reader";
import { EventsPanel, GenerationsPanel, MemoriesPanel, MissingPanel, MonthPanel, NewestPanel, SHOWN_EVENTS } from "./Panels";
import StatTiles from "./StatTiles";

interface FamilyBoardProps {
  /** The family of the numbers. */
  family: { id: string; slug: string };
  overview: FamilyOverview;
  reader: Reader;
  /** The reader may fill in what is missing. */
  canEdit?: boolean;
  /** The feed tells of this family only. */
  only?: boolean;
  /** Under the panels of the right side. */
  children?: ReactNode;
}

/**
 * Numbers, coming days and the feed. On a phone the coming days stand before
 * the feed, which has no end; on a wide screen they stand beside it.
 */
export default async function FamilyBoard({ family, overview, reader, canEdit = false, only = false, children }: FamilyBoardProps) {
  const upcoming = overview.events.slice(0, SHOWN_EVENTS);
  const [t, initial, replies, memories] = await Promise.all([
    getTranslations("social"),
    feedPage(reader, { familyId: only ? family.id : null }),
    repliesFor(reader, family.id, upcoming.flatMap(({ subject, occursOn }) => (subject ? [{ subject, occursOn }] : []))),
    onThisDay(family),
  ]);
  const families: FamilyOption[] = [...reader.families].map(([id, { name }]) => ({ id, name }));
  const suggestions = overview.events
    .filter(({ daysUntil, personId, type }) => daysUntil === 0 && personId && (type === "birthday" || type === "death_anniversary"))
    .slice(0, 3)
    .map(({ name, type }): Suggestion => ({ familyId: family.id, label: t(`suggest_${type as "birthday" | "death_anniversary"}`, { name }), text: t(`suggest_${type as "birthday" | "death_anniversary"}_text`, { name }) }));

  return (
    <div className="space-y-6">
      <StatTiles slug={family.slug} overview={overview} />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-start-3 lg:row-start-1">
          <EventsPanel family={family} events={upcoming} replies={replies} />
        </div>
        <section className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("feedTitle")}</h2>
          <NewsFeed families={families} familyId={only ? family.id : undefined} initial={initial} suggestions={suggestions} />
        </section>
        <div className="min-w-0 space-y-6 lg:col-start-3 lg:row-start-2">
          <MemoriesPanel memories={memories} />
          {canEdit && <MissingPanel slug={family.slug} overview={overview} />}
          <MonthPanel month={overview.month} />
          <GenerationsPanel slug={family.slug} generations={overview.generations} />
          <NewestPanel slug={family.slug} newest={overview.newest} />
          {children}
        </div>
      </div>
    </div>
  );
}
