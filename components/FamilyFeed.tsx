import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  Cake,
  FlowerTulip,
  StarFour,
  UserPlus,
  Images,
  MapPin,
  CalendarDots,
  GitCommit,
  BookOpen,
} from "@phosphor-icons/react/ssr";

/* ------------------------------------------------------------------ */
/* Types (server component — data is prepared by the parent page)      */
/* ------------------------------------------------------------------ */

export interface FeedEvent {
  id: string;
  type: "birthday" | "death_anniversary" | "custom_event";
  personName: string;
  personId?: string | null;
  dateLabel: string;
  daysUntil: number;
}

export interface FeedMember {
  id: string;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
  birth_year: number | null;
}

export interface FeedPhoto {
  id: string;
  person_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
  person_name: string;
}

export interface FeedGrave {
  id: string;
  person_id: string;
  person_name: string;
  cemetery_name: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  is_prepared: boolean | null;
}

interface Props {
  familySlug: string;
  events: FeedEvent[];
  newestMembers: FeedMember[];
  photos: FeedPhoto[];
  graves: FeedGrave[];
  todayLabel: string;
  todayLunarLabel: string;
}

/**
 * FamilyFeed — "mạng xã hội dòng họ": upcoming giỗ + sinh nhật, newest
 * members, fresh photos, graves with coordinates, and today's calendar.
 */
export default async function FamilyFeed({
  familySlug,
  events,
  newestMembers,
  photos,
  graves,
  todayLabel,
  todayLunarLabel,
}: Props) {
  const t = await getTranslations("familyFeed");

  const giỗ = events.filter((e) => e.type === "death_anniversary");
  const birthdays = events.filter((e) => e.type === "birthday");
  const customs = events.filter((e) => e.type === "custom_event");
  const sortedEvents = [...giỗ, ...birthdays, ...customs].sort(
    (a, b) => a.daysUntil - b.daysUntil,
  );

  const feedCards = [
    {
      title: t("upcomingEvents"),
      href: `/f/${familySlug}/events`,
      icon: <FlowerTulip weight="duotone" className="size-5 text-purple-600" />,
      content:
        sortedEvents.length === 0 ? (
          <p className="text-sm text-stone-400 italic">{t("noEvents")}</p>
        ) : (
          <ul className="space-y-2">
            {sortedEvents.slice(0, 6).map((ev) => (
              <li key={ev.id} className="flex items-center gap-2.5 text-sm">
                <span
                  className={
                    ev.type === "death_anniversary"
                      ? "text-purple-500"
                      : ev.type === "birthday"
                        ? "text-amber-500"
                        : "text-emerald-500"
                  }
                >
                  {ev.type === "death_anniversary" ? (
                    <FlowerTulip weight="fill" className="size-3.5" />
                  ) : ev.type === "birthday" ? (
                    <Cake weight="fill" className="size-3.5" />
                  ) : (
                    <StarFour weight="fill" className="size-3.5" />
                  )}
                </span>
                <span className="flex-1 truncate font-medium text-stone-700 dark:text-stone-200">
                  {ev.personName}
                </span>
                <span className="text-xs text-stone-400">{ev.dateLabel}</span>
                <span className="rounded-full bg-stone-100 dark:bg-stone-700 px-2 py-0.5 text-[11px] font-semibold text-stone-500 dark:text-stone-300">
                  {ev.daysUntil === 0
                    ? t("today")
                    : t("inDays", { days: ev.daysUntil })}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
    {
      title: t("newestMembers"),
      href: `/f/${familySlug}/members`,
      icon: <UserPlus weight="duotone" className="size-5 text-teal-600" />,
      content:
        newestMembers.length === 0 ? (
          <p className="text-sm text-stone-400 italic">{t("noMembers")}</p>
        ) : (
          <ul className="space-y-2">
            {newestMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-2.5 text-sm">
                <span className="relative">
                  {m.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.avatar_url}
                      alt={m.full_name}
                      className="size-8 rounded-full object-cover bg-stone-100"
                    />
                  ) : (
                    <span className="flex size-8 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 text-xs font-bold">
                      {m.full_name.slice(0, 1)}
                    </span>
                  )}
                </span>
                <span className="flex-1 truncate font-medium text-stone-700 dark:text-stone-200">
                  {m.full_name}
                </span>
                <span className="text-xs text-stone-400">
                  {m.created_at ? new Date(m.created_at).toLocaleDateString("vi-VN") : ""}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
    {
      title: t("freshPhotos"),
      href: `/f/${familySlug}/members`,
      icon: <Images weight="duotone" className="size-5 text-rose-500" />,
      content:
        photos.length === 0 ? (
          <p className="text-sm text-stone-400 italic">{t("noPhotos")}</p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {photos.slice(0, 6).map((ph) => (
              <div key={ph.id} className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ph.storage_path}
                  alt={ph.person_name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1 pt-3 pb-0.5 text-[9px] font-medium text-white truncate">
                  {ph.person_name}
                </span>
              </div>
            ))}
          </div>
        ),
    },
    {
      title: t("graves"),
      href: `/f/${familySlug}/map`,
      icon: <MapPin weight="duotone" className="size-5 text-emerald-600" />,
      content:
        graves.length === 0 ? (
          <p className="text-sm text-stone-400 italic">{t("noGraves")}</p>
        ) : (
          <ul className="space-y-2">
            {graves.slice(0, 5).map((g) => (
              <li key={g.id} className="flex items-center gap-2.5 text-sm">
                <MapPin weight="fill" className="size-3.5 shrink-0 text-emerald-500" />
                <span className="flex-1 truncate font-medium text-stone-700 dark:text-stone-200">
                  {g.person_name}
                </span>
                <span className="text-xs text-stone-400">
                  {g.cemetery_name ?? (g.gps_lat ? `${g.gps_lat.toFixed(4)}, ${g.gps_lng?.toFixed(4)}` : t("noCoords"))}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Today banner */}
      <div className="rounded-2xl border border-amber-200/60 dark:border-amber-800/40 bg-linear-to-r from-amber-50 to-white dark:from-amber-950/30 dark:to-stone-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600/70">
            {t("today")}
          </p>
          <p className="text-xl font-serif font-bold text-stone-800 dark:text-stone-100">
            {todayLabel}
          </p>
          <p className="text-sm font-medium text-amber-700/80 dark:text-amber-300/80">
            {todayLunarLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <QuickLink href={`/f/${familySlug}/timeline`} icon={<GitCommit weight="duotone" className="size-4" />} label={t("timeline")} />
          <QuickLink href={`/f/${familySlug}/events`} icon={<CalendarDots weight="duotone" className="size-4" />} label={t("events")} />
          <QuickLink href={`/f/${familySlug}/map`} icon={<MapPin weight="duotone" className="size-4" />} label={t("map")} />
          <QuickLink href={`/f/${familySlug}/dashboard`} icon={<BookOpen weight="duotone" className="size-4" />} label={t("familyHome")} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {feedCards.map((card) => (
          <section
            key={card.title}
            className="rounded-2xl border border-stone-200/70 dark:border-stone-700/70 bg-white dark:bg-stone-800 p-5 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-800 dark:text-stone-100">
                {card.icon}
                {card.title}
              </h3>
              <Link
                href={card.href}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 dark:text-teal-400"
              >
                {t("viewAll")}
              </Link>
            </div>
            {card.content}
          </section>
        ))}
      </div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:border-teal-400 hover:text-teal-600 transition-colors"
    >
      {icon}
      {label}
    </Link>
  );
}
