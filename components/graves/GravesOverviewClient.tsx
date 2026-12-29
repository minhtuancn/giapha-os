"use client";

import {
  Broom,
  CalendarHeart,
  Check,
  CubeTransparent,
  FlowerLotus,
  MagnifyingGlass,
  MapPin,
  NavigationArrow,
  Plant,
  Plus,
  UserCircle,
} from "@phosphor-icons/react";
import SearchSelect from "@/components/SearchSelect";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { recordGraveCare } from "@/app/actions/graves";
import PersonPhoto from "@/components/PersonPhoto";
import { directionsUrl, formatDay } from "@/lib/graves/format";
import type { GravesOverview, GraveSummary } from "@/lib/graves/overview";
import { normalizeName } from "@/utils/fuzzyMatch";

type Filter = "all" | "careDue" | "soon" | "noLocation";

const SOON_DAYS = 30;

const FILTERS: Record<Filter, (grave: GraveSummary) => boolean> = {
  all: () => true,
  careDue: (grave) => grave.careDue,
  soon: (grave) => grave.anniversary !== null && grave.anniversary.daysUntil <= SOON_DAYS,
  noLocation: (grave) => grave.lat == null || grave.lng == null,
};

interface GravesOverviewClientProps extends GravesOverview {
  canEdit: boolean;
  thanhMinh: { date: string; daysUntil: number };
}

export default function GravesOverviewClient({ graves, withoutGrave, living, canEdit, thanhMinh }: GravesOverviewClientProps) {
  const t = useTranslations("graveCare");
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();

  const shown = useMemo(() => {
    const needle = normalizeName(query);
    return graves.filter(
      (grave) =>
        FILTERS[filter](grave) &&
        (!needle || normalizeName([grave.name, grave.cemetery, grave.address, grave.caretaker?.name].join(" ")).includes(needle)),
    );
  }, [graves, filter, query]);

  const upcoming = useMemo(
    () => graves.filter(FILTERS.soon).sort((a, b) => a.anniversary!.daysUntil - b.anniversary!.daysUntil).slice(0, 5),
    [graves],
  );

  const recordCare = (id: string) => {
    setSavingId(id);
    setError(false);
    startTransition(async () => {
      const result = await recordGraveCare(id).catch(() => ({ ok: false }));
      setError(!result.ok);
      setSavingId(null);
      router.refresh();
    });
  };

  const counts = Object.fromEntries(
    Object.entries(FILTERS).map(([key, matches]) => [key, graves.filter(matches).length]),
  ) as Record<Filter, number>;

  const tiles: Array<{ key: Filter; icon: typeof Broom; tone: string }> = [
    { key: "all", icon: FlowerLotus, tone: "text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-900/40" },
    { key: "careDue", icon: Broom, tone: "text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-900/40" },
    { key: "soon", icon: CalendarHeart, tone: "text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-900/40" },
    { key: "noLocation", icon: MapPin, tone: "text-stone-600 bg-stone-100 dark:text-stone-300 dark:bg-stone-800" },
  ];

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 p-6 text-white shadow-lg lg:col-span-2">
          <FlowerLotus weight="duotone" className="absolute -bottom-10 -right-6 size-52 text-white/10" aria-hidden="true" />
          <h2 className="font-serif text-2xl font-bold">
            {thanhMinh.daysUntil === 0 ? t("thanhMinhToday") : t("thanhMinhIn", { days: thanhMinh.daysUntil })}
          </h2>
          <p className="mt-1 max-w-lg text-sm text-teal-50">
            {counts.careDue > 0
              ? t("thanhMinhDue", { date: formatDay(thanhMinh.date), count: counts.careDue })
              : t("thanhMinhReady", { date: formatDay(thanhMinh.date) })}
          </p>
          <div className="relative mt-5 flex flex-wrap gap-2">
            <Link href="/dashboard/graves/3d" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-teal-800 transition-transform hover:-translate-y-0.5">
              <CubeTransparent weight="duotone" className="size-5" aria-hidden="true" />
              {t("visit3d")}
            </Link>
            <Link href="/dashboard/cemetery-map" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10">
              <MapPin weight="duotone" className="size-5" aria-hidden="true" />
              {t("openMap")}
            </Link>
          </div>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("upcoming")}</h2>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{t("noUpcoming")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
              {upcoming.map((grave) => (
                <li key={grave.id}>
                  <Link href={`/dashboard/graves/${grave.id}`} className="flex min-h-12 items-center gap-3 py-1.5 text-sm hover:text-teal-700">
                    <PersonPhoto src={grave.avatarUrl} gender={grave.gender} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{grave.name}</span>
                      <span className="block text-xs text-stone-500 dark:text-stone-400">{grave.anniversary!.label}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                      {t("inDays", { days: grave.anniversary!.daysUntil })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/dashboard/events" className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300">
            {t("allEvents")}
          </Link>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label={t("filter")}>
        {tiles.map(({ key, icon: Icon, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`flex items-center gap-3 rounded-2xl border bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md dark:bg-stone-900 ${
              filter === key ? "border-teal-600 ring-2 ring-teal-600/20" : "border-stone-200 dark:border-stone-700"
            }`}
          >
            <span className={`hidden size-11 shrink-0 items-center justify-center rounded-xl sm:flex ${tone}`}>
              <Icon weight="duotone" className="size-6" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-2xl font-bold text-stone-900 dark:text-stone-100">{counts[key]}</span>
              <span className="block text-xs text-stone-500 dark:text-stone-400">{t(`filters.${key}`)}</span>
            </span>
          </button>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative block flex-1">
          <span className="sr-only">{t("search")}</span>
          <MagnifyingGlass className="absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-stone-500 dark:text-stone-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            className="input-base min-h-12 w-full pl-11"
          />
        </label>
        {canEdit && living.length > 0 && (
          <SearchSelect
            label={t("addPrepared")}
            value=""
            placeholder={t("addPrepared")}
            onChange={(id) => router.push(`/dashboard/members/${id}?prepareGrave=1#grave`)}
            options={living.map(({ id, name, birthYear }) => ({ value: id, label: birthYear ? `${name} (${birthYear})` : name }))}
            className="input-base min-h-12 text-base sm:w-64"
          />
        )}
        </div>
        {error && <p role="alert" className="text-sm text-rose-600">{t("actionFailed")}</p>}

        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
            {graves.length === 0 ? t("noGraves") : t("noMatch")}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((grave) => (
              <li
                key={grave.id}
                className="group relative flex flex-col rounded-2xl border border-stone-200 bg-white p-4 transition-shadow hover:shadow-md dark:border-stone-700 dark:bg-stone-900"
              >
                <div className="flex items-start gap-3">
                  <span className="relative shrink-0">
                    <PersonPhoto src={grave.avatarUrl} gender={grave.gender} className="size-16" />
                    {grave.incenseBurning && (
                      <span className="absolute -bottom-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full bg-stone-700 text-amber-200 ring-2 ring-white dark:ring-stone-900">
                        <Plant weight="fill" className="size-4" aria-label={t("incenseBurning")} />
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-serif text-base font-bold text-stone-900 dark:text-stone-100">
                      <Link href={`/dashboard/graves/${grave.id}`} className="after:absolute after:inset-0">
                        {grave.name}
                      </Link>
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {[
                        grave.generation && t("generation", { number: grave.generation }),
                        (grave.birthYear || grave.deathYear) && `${grave.birthYear ?? "?"} – ${grave.deathYear ?? ""}`,
                        grave.prepared && t("preparedGrave"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </div>

                <dl className="mt-3 flex-1 space-y-1.5 text-sm text-stone-600 dark:text-stone-300">
                  <div className="flex gap-2">
                    <dt><MapPin weight="duotone" className="mt-0.5 size-4 text-stone-500 dark:text-stone-400" aria-label={t("cemetery")} /></dt>
                    <dd className="min-w-0 truncate">{grave.cemetery ?? grave.address ?? t("unnamedCemetery")}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt><UserCircle weight="duotone" className="mt-0.5 size-4 text-stone-500 dark:text-stone-400" aria-label={t("caretaker")} /></dt>
                    <dd className="min-w-0 truncate">{grave.caretaker?.name ?? t("noCaretaker")}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt><Broom weight="duotone" className="mt-0.5 size-4 text-stone-500 dark:text-stone-400" aria-label={t("care")} /></dt>
                    <dd className={grave.careDue ? "font-medium text-amber-700 dark:text-amber-400" : ""}>
                      {grave.lastCare ? t("lastCare", { date: formatDay(grave.lastCare) }) : t("neverCared")}
                    </dd>
                  </div>
                </dl>

                <div className="relative z-10 mt-4 flex gap-2">
                  {canEdit && (
                    <button
                      type="button"
                      disabled={savingId !== null}
                      onClick={() => recordCare(grave.id)}
                      className={`min-h-11 flex-1 disabled:opacity-60 ${grave.careDue ? "btn-primary justify-center" : "btn"}`}
                    >
                      {grave.careDue ? <Broom weight="duotone" className="size-4" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                      {savingId === grave.id ? t("saving") : t("recordCare")}
                    </button>
                  )}
                  <Link href={`/dashboard/graves/3d?grave=${grave.id}`} className="btn size-11 px-0" aria-label={t("see3d", { name: grave.name })} title={t("visit3d")}>
                    <CubeTransparent weight="duotone" className="size-5" aria-hidden="true" />
                  </Link>
                  {grave.lat != null && grave.lng != null && (
                    <a href={directionsUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer" className="btn size-11 px-0" aria-label={t("directionsTo", { name: grave.name })} title={t("directions")}>
                      <NavigationArrow weight="duotone" className="size-5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {withoutGrave.length > 0 && (
        <section className="rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
          <h2 className="font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{t("withoutGrave", { count: withoutGrave.length })}</h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("withoutGraveHint")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {withoutGrave.slice(0, 30).map((person) => (
              <li key={person.id}>
                <Link href={`/dashboard/members/${person.id}#grave`} className="btn min-h-11 gap-2">
                  <PersonPhoto src={person.avatarUrl} gender={person.gender} className="size-8" />
                  {canEdit && <Plus className="size-4" aria-hidden="true" />}
                  {person.name}
                  {person.deathYear ? ` (${person.deathYear})` : ""}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
