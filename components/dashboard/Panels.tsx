import type { Icon } from "@phosphor-icons/react";
import { ArrowRight, Baby, Cake, CalendarDots, CalendarStar, Camera, ChatCircleText, FlowerTulip, HandsPraying, UserPlus, Wrench } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import PersonPhoto from "@/components/PersonPhoto";
import ReplyBar from "@/components/events/ReplyBar";
import TimeAgo from "@/components/social/TimeAgo";
import type { Memory } from "@/lib/dashboard/onThisDay";
import { replyKey, type ReplySummary } from "@/lib/events/day";
import type { FamilyOverview, UpcomingEvent } from "@/lib/dashboard/overview";

function Panel({ title, more, children }: { title: string; more?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="card-base p-4 sm:p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h2>
        {more && (
          <Link href={more.href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
            {more.label}
            <ArrowRight weight="bold" className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const EVENT_ICONS: Record<UpcomingEvent["type"], Icon> = { birthday: Cake, death_anniversary: FlowerTulip, grave_maintenance: Wrench, custom_event: CalendarDots };

/** Opens each list for the family of this board, which need not be the one last chosen. What the records lack, the most useful first; nothing when all is there. */
export async function MissingPanel({ slug, overview: { missing, withoutGrave } }: { slug: string; overview: FamilyOverview }) {
  const t = await getTranslations("dashboardFamily.missing");
  const gaps = [
    { key: "links", count: missing.links, href: `/f/${slug}/link-relatives` },
    { key: "memorialDay", count: missing.memorialDay, href: `/f/${slug}/members?filter=no_memorial_day` },
    { key: "grave", count: withoutGrave, href: `/f/${slug}/graves` },
    { key: "birthYear", count: missing.birthYear, href: `/f/${slug}/members?filter=no_birth_year` },
    { key: "photo", count: missing.photo, href: `/f/${slug}/members?filter=no_photo` },
  ].filter(({ count }) => count > 0);
  if (!gaps.length) return null;
  return (
    <Panel title={t("title")}>
      <ul className="divide-y divide-stone-100 dark:divide-stone-700">
        {gaps.map(({ key, count, href }) => (
          <li key={key}>
            <Link href={href} className="flex min-h-12 items-center justify-between gap-3 py-2 text-base hover:text-teal-700 dark:hover:text-teal-300">
              {t(key)}
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">{t("people", { count })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** How many of the coming days are listed. */
export const SHOWN_EVENTS = 6;

/** Birthdays, death anniversaries and other days of the next weeks. */
export async function EventsPanel({ family: { id: familyId, slug }, events, replies }: { family: { id: string; slug: string }; events: UpcomingEvent[]; replies: Map<string, ReplySummary> }) {
  const t = await getTranslations("dashboardFamily.upcomingEvents");
  return (
    <Panel title={t("title")} more={{ href: `/f/${slug}/events`, label: t("viewAll") }}>
      {events.length === 0 ? (
        <p className="py-4 text-sm text-stone-600 dark:text-stone-300">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-stone-100 dark:divide-stone-700">
          {events.map(({ id, personId, name, date, type, daysUntil, subject, occursOn }) => {
            const Mark = EVENT_ICONS[type];
            const reply = subject && replies.get(replyKey(subject, occursOn));
            return (
              <li key={id}>
                <Link href={personId ? `/dashboard/members/${personId}` : subject?.startsWith("event:") ? `/dashboard/family-events/${subject.slice(6)}` : `/f/${slug}/events`} className="flex min-h-14 items-center gap-3 py-2 hover:text-teal-700 dark:hover:text-teal-300">
                  <Mark weight="duotone" className="size-6 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{name}</span>
                    <span className="block text-sm text-stone-500 dark:text-stone-400">
                      {t(`type_${type}`)} · {date}
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm ${daysUntil <= 1 ? "rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" : "text-stone-600 dark:text-stone-300"}`}>
                    {daysUntil === 0 ? t("today") : daysUntil === 1 ? t("tomorrow") : t("daysLeft", { days: daysUntil })}
                  </span>
                </Link>
                {subject && reply && <ReplyBar familyId={familyId} subject={subject} occursOn={occursOn} name={name} initial={reply} className="pb-3 pl-9" />}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const MEMORY_ICONS: Record<Memory["kind"], Icon> = { photo: Camera, event: CalendarStar, post: ChatCircleText, birth: Baby, death: FlowerTulip };

/** What happened on this day in earlier years; nothing is shown when nothing did. */
export async function MemoriesPanel({ memories }: { memories: Memory[] }) {
  const t = await getTranslations("dashboardFamily.memories");
  if (memories.length === 0) return null;
  return (
    <Panel title={t("title")}>
      <ul className="space-y-1">
        {memories.map(({ id, kind, year, years, title, image, href }) => {
          const Mark = MEMORY_ICONS[kind];
          return (
            <li key={id}>
              <Link href={href} className="block py-2 hover:text-teal-700 dark:hover:text-teal-300">
                <span className="flex items-start gap-3">
                  <Mark weight="duotone" className="size-6 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-3 break-words text-base font-medium">{title || t(kind)}</span>
                    <span className="block text-sm text-stone-500 dark:text-stone-400">
                      {title ? `${t(kind)} · ` : ""}
                      {t("ago", { year, years })}
                    </span>
                  </span>
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {image && <img src={image} alt="" loading="lazy" className="mt-2 max-h-56 w-full rounded-xl bg-stone-100 object-cover dark:bg-stone-900" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** How many people each generation has, as bars with their numbers. */
export async function GenerationsPanel({ slug, generations }: { slug: string; generations: FamilyOverview["generations"] }) {
  const t = await getTranslations("dashboardFamily.generations");
  if (generations.length === 0) return null;
  const most = Math.max(...generations.map(({ count }) => count));
  return (
    <Panel title={t("title")} more={{ href: `/f/${slug}/stats`, label: t("more") }}>
      <ol className="space-y-1.5">
        {generations.map(({ generation, count }) => (
          <li key={generation} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-sm">
            <span className="text-stone-600 dark:text-stone-300">{t("one", { generation })}</span>
            <span className="h-4" aria-hidden="true">
              <span className="block h-full rounded-r bg-teal-600 dark:bg-teal-500" style={{ width: `${Math.max(1, (count / most) * 100)}%` }} />
            </span>
            <span className="min-w-8 text-right font-semibold tabular-nums text-stone-900 dark:text-stone-100">{count}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** What the family added in the last thirty days. */
export async function MonthPanel({ month }: { month: FamilyOverview["month"] }) {
  const t = await getTranslations("dashboardFamily.month");
  const parts: Array<[keyof FamilyOverview["month"], Icon]> = [
    ["people", UserPlus],
    ["photos", Camera],
    ["posts", ChatCircleText],
    ["visits", HandsPraying],
  ];
  return (
    <Panel title={t("title")}>
      <dl className="grid grid-cols-2 gap-3">
        {parts.map(([key, Mark]) => (
          <div key={key} className="flex items-center gap-3">
            <Mark weight="duotone" className="size-6 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs text-stone-500 dark:text-stone-400">{t(key)}</dt>
              <dd className="text-xl font-bold text-stone-900 dark:text-stone-100">{month[key]}</dd>
            </div>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** The people added last. */
export async function NewestPanel({ slug, newest }: { slug: string; newest: FamilyOverview["newest"] }) {
  const t = await getTranslations("dashboardFamily.newest");
  if (newest.length === 0) return null;
  return (
    <Panel title={t("title")} more={{ href: `/f/${slug}/members`, label: t("more") }}>
      <ul>
        {newest.map(({ id, full_name, avatar_url, gender, created_at }) => (
          <li key={id}>
            <Link href={`/dashboard/members/${id}`} className="flex min-h-13 items-center gap-3 py-1.5 hover:text-teal-700 dark:hover:text-teal-300">
              <PersonPhoto src={avatar_url} gender={gender} />
              <span className="min-w-0 flex-1 truncate text-base font-medium">{full_name}</span>
              <TimeAgo time={created_at} className="shrink-0 text-xs text-stone-500 dark:text-stone-400" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
