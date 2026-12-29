import PersonPhoto from "@/components/PersonPhoto";
import { ArrowRight, Broom, CubeTransparent, FlowerLotus, MapPin } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { nextThanhMinh } from "@/lib/calendar/thanhMinh";
import { loadGravesOverview } from "@/lib/graves/load";
import { daysBetween } from "@/lib/graves/overview";

/** What the family's graves need, with the ways into them. */
export async function GravesCard({ slug, familyId }: { slug: string; familyId: string }) {
  const [t, { graves, withoutGrave }] = await Promise.all([getTranslations("graveCare"), loadGravesOverview([familyId])]);
  const today = new Date();
  const due = graves.filter(({ careDue }) => careDue);
  const days = daysBetween(today, nextThanhMinh(today));

  return (
    <section className="card-base p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">
          <FlowerLotus weight="duotone" className="size-6 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          {t("title")}
        </h2>
        <Link href={`/f/${slug}/graves`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
          {t("openAll")}
          <ArrowRight weight="bold" className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
        {days === 0 ? t("thanhMinhToday") : t("thanhMinhIn", { days })}
      </p>

      {graves.length === 0 ? (
        <p className="mt-3 rounded-xl bg-stone-50 p-4 text-sm text-stone-500 dark:bg-stone-900 dark:text-stone-400">
          {t("cardEmpty", { count: withoutGrave.length })}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-100 dark:divide-stone-700">
          {[...due, ...graves.filter(({ careDue }) => !careDue)].slice(0, 4).map((grave) => (
            <li key={grave.id}>
              <Link href={`/dashboard/graves/${grave.id}`} className="flex min-h-12 items-center gap-3 py-2 text-sm hover:text-teal-700 dark:hover:text-teal-300">
                <PersonPhoto src={grave.avatarUrl} gender={grave.gender} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{grave.name}</span>
                  <span className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{grave.cemetery ?? t("unnamedCemetery")}</span>
                  </span>
                </span>
                {grave.careDue && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                    <Broom weight="duotone" className="size-3.5" aria-hidden="true" />
                    {t("careDue")}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {graves.length > 0 && (
        <Link href="/dashboard/graves/3d" className="btn mt-3 min-h-11 w-full">
          <CubeTransparent weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          {t("visit3d")}
        </Link>
      )}
    </section>
  );
}
