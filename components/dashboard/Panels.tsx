import type { Icon } from "@phosphor-icons/react";
import { ArrowRight, Cake, CalendarDots, Camera, ChatCircleText, FlowerTulip, HandsPraying, UserPlus, Wrench } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import PersonPhoto from "@/components/PersonPhoto";
import TimeAgo from "@/components/social/TimeAgo";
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

/** Birthdays, death anniversaries and other days of the next weeks. */
export async function EventsPanel({ slug, events }: { slug: string; events: UpcomingEvent[] }) {
  const t = await getTranslations("dashboardFamily.upcomingEvents");
  return (
    <Panel title={t("title")} more={{ href: `/f/${slug}/events`, label: t("viewAll") }}>
      {events.length === 0 ? (
        <p className="py-4 text-sm text-stone-600 dark:text-stone-300">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-stone-100 dark:divide-stone-700">
          {events.slice(0, 6).map(({ id, personId, name, date, type, daysUntil }) => {
            const Mark = EVENT_ICONS[type];
            return (
              <li key={id}>
                <Link href={personId ? `/dashboard/members/${personId}` : `/f/${slug}/events`} className="flex min-h-14 items-center gap-3 py-2 hover:text-teal-700 dark:hover:text-teal-300">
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
              </li>
            );
          })}
        </ul>
      )}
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
