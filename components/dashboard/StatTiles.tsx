import type { Icon } from "@phosphor-icons/react";
import { CalendarHeart, ChartDonut, FlowerLotus, GenderIntersex, TreeStructure, UsersThree } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { FamilyOverview } from "@/lib/dashboard/overview";

/** The numbers of a family at a glance; each opens the page behind it. */
export default async function StatTiles({ slug, overview }: { slug: string; overview: FamilyOverview }) {
  const t = await getTranslations("dashboardFamily.stats");
  const { total, male, female, deceased, generations, graves, withoutGrave, events, completeness } = overview;
  const tiles: Array<{ icon: Icon; label: string; value: string | number; note: string; href: string }> = [
    { icon: UsersThree, label: t("totalMembers"), value: total, note: t("livingAndDead", { living: total - deceased, deceased }), href: `/f/${slug}/members` },
    { icon: TreeStructure, label: t("generations"), value: generations.length, note: t("openTree"), href: `/f/${slug}/tree` },
    { icon: GenderIntersex, label: t("genderRatio"), value: `${male} / ${female}`, note: total > male + female ? t("genderUnknown", { count: total - male - female }) : t("genderComplete"), href: `/f/${slug}/stats` },
    { icon: FlowerLotus, label: t("graves"), value: graves, note: withoutGrave ? t("withoutGrave", { count: withoutGrave }) : t("gravesComplete"), href: `/f/${slug}/graves` },
    { icon: CalendarHeart, label: t("events"), value: events.length, note: events[0] ? events[0].name : t("noEvents"), href: `/f/${slug}/events` },
    { icon: ChartDonut, label: t("completeness"), value: `${completeness}%`, note: t("completenessNote"), href: `/f/${slug}/stats` },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label={t("title")}>
      {tiles.map(({ icon: Mark, label, value, note, href }) => (
        <li key={label}>
          <Link href={href} className="card-base group flex h-full flex-col p-4 transition hover:border-teal-400 hover:shadow-md">
            <span className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
              <Mark weight="duotone" className="size-5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span className="min-w-0">{label}</span>
            </span>
            <span className="mt-2 text-3xl font-bold text-stone-900 group-hover:text-teal-700 dark:text-stone-100 dark:group-hover:text-teal-300">{value}</span>
            <span className="mt-1 line-clamp-2 text-xs text-stone-500 dark:text-stone-400">{note}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
