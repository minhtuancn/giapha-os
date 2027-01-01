/* eslint-disable @next/next/no-img-element */
"use client";

import { BookOpenText, CalendarStar, Camera, FlowerLotus, HandsPraying, type Icon, Megaphone, PencilSimple, UserCircleCheck, UserPlus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import PersonPhoto from "@/components/PersonPhoto";
import type { ActivityKind, FeedActivity } from "@/lib/feed/types";
import TimeAgo from "./TimeAgo";

const ICONS: Record<ActivityKind, Icon> = {
  added: UserPlus,
  updated: PencilSimple,
  photos: Camera,
  graves: FlowerLotus,
  visits: HandsPraying,
  story: BookOpenText,
  event: CalendarStar,
  news: Megaphone,
  joined: UserCircleCheck,
};

/** Housekeeping: told in one quiet line, so posts and news stand out beside it. */
const QUIET: ReadonlySet<ActivityKind> = new Set(["added", "updated", "visits", "joined", "graves"]);
const QUIET_NAMES = 3;

/** Something done in the family, told in one sentence. */
export default function ActivityCard({ activity, familyName }: { activity: FeedActivity; familyName?: string }) {
  const t = useTranslations("social");
  const { what, actor, count, people, images, title, text, href } = activity;
  const Mark = ICONS[what];
  const more = count - people.length;
  if (QUIET.has(what) && !title && !text && !images.length) {
    const named = people.slice(0, QUIET_NAMES);
    // Additions, updates and graves count people; visits count visits, so only the names not shown are left.
    const left = (what === "added" || what === "updated" || what === "graves" ? count : people.length) - named.length;
    return (
      <article className="rounded-2xl border border-stone-200/70 bg-stone-50/70 px-3 py-2.5 dark:border-stone-700/60 dark:bg-stone-900/40">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-stone-200/70 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
            <Mark weight="bold" className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 text-sm text-stone-600 dark:text-stone-300">
            <p className="break-words">
              {t.rich(`activity.${what}`, { count, actor: actor?.full_name ?? t("unknownAuthor"), b: (name) => <span className="font-medium text-stone-700 dark:text-stone-200">{name}</span> })}
            </p>
            {named.length > 0 && (
              <p className="mt-0.5 break-words">
                {named.map((person, index) => (
                  <span key={person.id}>
                    {index > 0 && ", "}
                    <Link href={`/dashboard/members/${person.id}`} className="underline decoration-stone-300 underline-offset-2 hover:text-teal-700 dark:decoration-stone-600 dark:hover:text-teal-300">
                      {person.full_name}
                    </Link>
                  </span>
                ))}
                {left > 0 && (
                  <>
                    {" "}
                    <Link href={href} className="whitespace-nowrap text-teal-700 hover:underline dark:text-teal-300">
                      {t("andMore", { count: left })}
                    </Link>
                  </>
                )}
              </p>
            )}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-stone-500 dark:text-stone-400">
              <TimeAgo time={activity.created_at} />
              {familyName && <span className="min-w-0 truncate">· {familyName}</span>}
            </p>
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className="card-base px-4 py-4 sm:px-5">
      <header className="flex items-start gap-3">
        <span className="relative shrink-0">
          {actor ? (
            <PersonPhoto src={actor.avatar_url} gender={actor.gender} className="size-11" />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              <Mark weight="duotone" className="size-6" aria-hidden="true" />
            </span>
          )}
          {actor && (
            <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-white bg-teal-600 text-white dark:border-stone-800">
              <Mark weight="fill" className="size-3.5" aria-hidden="true" />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-base text-stone-800 dark:text-stone-100">
            {t.rich(`activity.${what}`, { count, actor: actor?.full_name ?? t("unknownAuthor"), b: (name) => <b className="font-semibold">{name}</b> })}
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-stone-500 dark:text-stone-400">
            <TimeAgo time={activity.created_at} />
            {familyName && <span className="min-w-0 truncate">· {familyName}</span>}
          </p>
        </div>
      </header>

      {title && (
        <Link href={href} className="mt-3 block break-words font-serif text-lg font-bold text-stone-900 hover:text-teal-700 dark:text-stone-100 dark:hover:text-teal-300">
          {title}
        </Link>
      )}
      {text && <p className="mt-2 line-clamp-4 whitespace-pre-wrap break-words text-base text-stone-700 dark:text-stone-200">{text}</p>}
      {people.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {people.map((person) => (
            <li key={person.id} className="max-w-full">
              <Link
                href={`/dashboard/members/${person.id}`}
                className="flex min-h-11 items-center gap-2 rounded-xl border border-stone-200 py-1 pl-1 pr-3 text-sm font-medium text-stone-800 hover:border-teal-400 hover:text-teal-700 dark:border-stone-600 dark:text-stone-100 dark:hover:text-teal-300"
              >
                <PersonPhoto src={person.avatar_url} gender={person.gender} className="size-9" />
                <span className="truncate">{person.full_name}</span>
              </Link>
            </li>
          ))}
          {(what === "added" || what === "updated" || what === "graves") && more > 0 && (
            <li>
              <Link href={href} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
                {t("andMore", { count: more })}
              </Link>
            </li>
          )}
        </ul>
      )}
      {images.length > 0 && (
        <Link href={href} className={`mt-3 grid gap-1 overflow-hidden rounded-xl ${images.length > 1 ? "grid-cols-2" : ""}`} aria-label={t("openPhotos")}>
          {images.map((image, index) => (
            <img key={`${image}-${index}`} src={image} alt="" loading="lazy" className={`w-full bg-stone-100 object-cover dark:bg-stone-900 ${images.length > 1 ? "aspect-square" : "max-h-96"}`} />
          ))}
        </Link>
      )}
    </article>
  );
}
