import { mapUrl } from "@/lib/graves/format";
import { formatStoredLunarDate } from "@/utils/dateHelpers";
import { GRAVE_EVENT_ICONS } from "@/components/icons";
import { MapPin, Ruler, Shapes, User } from "@phosphor-icons/react/ssr";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import QRCodeSection from "@/components/QRCodeSection";
import Headstone3D from "@/components/graves/Headstone3D";
import TombPreview from "@/components/graves/TombPreview";
import { carve, isForTwo, tombStyle, withoutIncense } from "@/lib/graves/tomb";
import { GuestVisit } from "@/components/graves/VisitPanel";
import { todayInVietnam } from "@/lib/events/day";
import { occasionOf } from "@/lib/graves/occasion";
import { getDb } from "@/lib/db";
import { getStorage } from "@/lib/storage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const t = await getTranslations("memorial");
  const { id } = await params;
  const { data: grave } = await getDb()
    .from("grave_records")
    .select("public_memorial, person_id")
    .eq("person_id", id)
    .eq("public_memorial", true)
    .maybeSingle();

  if (!grave) return { title: t("pageTitle") };

  const { data: person } = await getDb()
    .from("persons")
    .select("full_name, birth_year, death_year, avatar_url")
    .eq("id", grave.person_id)
    .maybeSingle();
  const name = person?.full_name ?? t("fallbackName");
  const years = [person?.birth_year, person?.death_year].filter(Boolean).join(" — ");

  return {
    title: `${t("metadataTitle", { name })}${years ? ` (${years})` : ""}`,
    description: t("metadataDescription", { name }),
    openGraph: {
      title: t("metadataTitle", { name }),
      description: years ? `${years}` : t("pageTitle"),
      images: person?.avatar_url ? [{ url: person.avatar_url }] : [],
    },
  };
}

function formatDate(dateStr: string | null, locale: string, unknownDate: string): string {
  if (!dateStr) return unknownDate;
  return new Date(dateStr).toLocaleDateString(locale, {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

export default async function MemorialPage({ params }: PageProps) {
  const [t, locale] = await Promise.all([getTranslations("memorial"), getLocale()]);
  const eventLabels: Record<string, string> = {
    burial: t("eventBurial"),
    exhumation: t("eventExhumation"),
    grave_construction: t("eventConstruction"),
    grave_renovation: t("eventRenovation"),
    cremation: t("eventCremation"),
    urn_placement: t("eventUrnPlacement"),
    cleaning: t("eventCleaning"),
    other: t("eventOther"),
  };
  const { id } = await params;
  const db = getDb();

  const { data: grave } = await db
    .from("grave_records")
    .select("*")
    .eq("person_id", id)
    .eq("public_memorial", true)
    .maybeSingle();

  if (!grave) notFound();

  const { data: person } = await db
    .from("persons")
    .select("id, full_name, gender, birth_year, birth_month, birth_day, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, avatar_url, note, place_of_birth, is_deceased, saint_name, religion")
    .eq("id", grave.person_id)
    .maybeSingle();

  if (!person) notFound();

  const stone = carve(person, grave.tomb_faith, grave.tomb_portrait);
  const style = tombStyle(grave.tomb_style, grave.grave_status);
  // The public sees the name of a partner who has died; the place of a living one stays blank.
  const { data: partner } = isForTwo(style) && grave.partner_person_id
    ? await db.from("persons").select("full_name, birth_year, death_year, saint_name, religion, avatar_url")
        .eq("id", grave.partner_person_id).eq("family_id", grave.family_id).eq("is_deceased", true).maybeSingle()
    : { data: null };

  const [{ data: events }, { data: photos }, { data: cemetery }] = await Promise.all([
    db
      .from("grave_events")
      .select("*")
      .eq("grave_id", grave.id)
      .order("event_date", { ascending: true, nullsFirst: false })
      .execute(),
    db
      .from("grave_photos")
      .select("*")
      .eq("grave_id", grave.id)
      .eq("is_panorama", false)
      .order("created_at", { ascending: true })
      .execute(),
    grave.cemetery_id
      ? db.from("cemeteries").select("*").eq("id", grave.cemetery_id).maybeSingle()
      : Promise.resolve({ data: null } as any),
  ]);

  const birthStr = [person.birth_day, person.birth_month, person.birth_year]
    .filter(Boolean).join("/") || t("unknown");
  const lunarDay = formatStoredLunarDate(null, person.lunar_death_month, person.lunar_death_day, null);
  const deathStr = [
    [person.death_day, person.death_month, person.death_year].filter(Boolean).join("/"),
    lunarDay && t("lunarDay", { date: lunarDay }),
  ].filter(Boolean).join(" · ") || t("unknown");

  const occasion = occasionOf(
    {
      anniversaryIn: null,
      diedOn: person.death_year && person.death_month && person.death_day ? new Date(person.death_year, person.death_month - 1, person.death_day) : null,
      martyr: cemetery?.kind === "martyrs",
    },
    todayInVietnam(),
  );

  const pageUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/memorial/${id}`;

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#0a0a0a] selection:bg-amber-500/30 font-sans pb-12">
      {/* Premium Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-stone-900 to-stone-800 dark:from-black dark:to-stone-900 text-white py-20 px-4">
        {/* Subtle Background Elements */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-3xl h-64 bg-amber-500/10 blur-[100px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-stone-50 dark:from-[#0a0a0a] to-transparent z-10 pointer-events-none"></div>

        <div className="max-w-3xl mx-auto text-center relative z-20 fade-in">
          <p className="text-amber-400/80 text-xs sm:text-sm font-medium mb-8 tracking-[0.2em] uppercase">
            {t("title")}
          </p>

          {/* Premium Avatar */}
          <div className="relative inline-block mb-6 hover-lift">
            <div className="absolute inset-0 bg-gradient-to-tr from-amber-400 via-amber-200 to-amber-600 rounded-full blur-md opacity-60"></div>
            <div className="relative p-1 bg-gradient-to-tr from-amber-400 via-amber-200 to-amber-600 rounded-full">
              {person.avatar_url ? (
                <Image
                  src={person.avatar_url}
                  alt={person.full_name}
                  width={140}
                  height={140}
                  className="w-32 h-32 sm:w-40 sm:h-40 rounded-full object-cover border-4 border-stone-900 shadow-2xl bg-stone-800"
                />
              ) : (
                <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-stone-800 border-4 border-stone-900 flex items-center justify-center text-5xl shadow-2xl">
                  <User weight="duotone" className="size-16 text-stone-500 dark:text-stone-400" />
                </div>
              )}
            </div>
          </div>

          {/* Name & Dates */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold leading-[1.35]! mb-2 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-amber-50 via-white to-amber-100 drop-shadow-sm">
            {person.full_name}
          </h1>
          <p className="text-amber-200/90 text-lg sm:text-xl font-light tracking-widest mb-8">
            {person.birth_year ?? "?"} — {person.death_year ?? "?"}
          </p>

          {/* Epitaph / Quote */}
          {grave.epitaph && (
            <div className="relative max-w-xl mx-auto mt-4">
              <div className="absolute top-0 left-4 text-amber-500/20 text-6xl font-serif leading-none -translate-y-4">&quot;</div>
              <blockquote className="italic text-stone-300 dark:text-stone-400 text-lg sm:text-xl font-serif px-10 py-2">
                {grave.epitaph}
              </blockquote>
              <div className="absolute bottom-0 right-4 text-amber-500/20 text-6xl font-serif leading-none translate-y-6">&quot;</div>
            </div>
          )}

          {/* The grave in the evening, with a drawing where 3D is not available */}
          <TombPreview
            night
            className="mx-auto mt-10 h-80 max-w-3xl border-stone-700! sm:h-[26rem]"
            tomb={{
              id: grave.id,
              ...stone,
              style,
              partner: partner && {
                ...carve(partner, null, grave.tomb_portrait),
                lines: [partner.birth_year || partner.death_year ? `${partner.birth_year ?? "?"} – ${partner.death_year ?? ""}` : ""],
              },
              partnerOnLeft: person.gender !== "female",
              prepared: Boolean(grave.is_prepared) && !person.is_deceased,
              burning: !withoutIncense(stone.faith),
              lines: [person.birth_year || person.death_year ? `${person.birth_year ?? "?"} – ${person.death_year ?? ""}` : ""],
            }}
            fallback={
              <div className="flex h-full items-center justify-center">
                <Headstone3D
                  name={person.full_name}
                  birthYear={person.birth_year}
                  deathYear={person.death_year}
                  epitaph={grave.epitaph}
                  headstoneText={grave.headstone_text}
                  gender={person.gender}
                  isPrepared={grave.is_prepared}
                />
              </div>
            }
          />
        </div>
      </div>

      {/* Main Content - Bento Grid */}
      <div className="max-w-5xl mx-auto px-4 py-8 relative z-20 -mt-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Biography */}
          <section className="glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in relative overflow-hidden group">
            <div className="absolute -right-12 -top-12 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl group-hover:bg-teal-500/10 transition-colors pointer-events-none"></div>
            <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-6 flex items-center gap-3">
              <span className="w-1.5 h-6 bg-amber-500 rounded-full inline-block shadow-sm shadow-amber-500/20"></span>
              {t("biography")}
            </h2>
            <dl className="space-y-4 text-sm sm:text-base">
              <div className="flex flex-col sm:flex-row sm:gap-4 items-start sm:items-center">
                <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("birthDate")}</dt>
                <dd className="font-semibold text-stone-800 dark:text-stone-200">{birthStr}</dd>
              </div>
              <div className="flex flex-col sm:flex-row sm:gap-4 items-start sm:items-center">
                <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("deathDate")}</dt>
                <dd className="font-semibold text-stone-800 dark:text-stone-200">{deathStr}</dd>
              </div>
              {person.place_of_birth && (
                <div className="flex flex-col sm:flex-row sm:gap-4 items-start sm:items-center">
                  <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("birthplace")}</dt>
                  <dd className="font-semibold text-stone-800 dark:text-stone-200">{person.place_of_birth}</dd>
                </div>
              )}
              {grave.cause_of_death && (
                <div className="flex flex-col sm:flex-row sm:gap-4 items-start sm:items-center">
                  <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("causeOfDeath")}</dt>
                  <dd className="font-semibold text-stone-800 dark:text-stone-200">{grave.cause_of_death}</dd>
                </div>
              )}
              {person.note && (
                <div className="pt-4 mt-2 border-t border-stone-200/50 dark:border-stone-800/50">
                  <dt className="text-stone-500 dark:text-stone-400 mb-2 font-medium">{t("notes")}</dt>
                  <dd className="text-stone-700 dark:text-stone-300 whitespace-pre-wrap leading-relaxed">{person.note}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Grave Info & QR Code - Stacked */}
          <div className="flex flex-col gap-6">
            {(grave.cemetery_name || grave.cemetery_address || grave.gps_lat != null) && (
              <section className="glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in relative overflow-hidden group">
                <div className="absolute -left-12 -top-12 w-32 h-32 bg-sky-500/5 rounded-full blur-2xl group-hover:bg-sky-500/10 transition-colors pointer-events-none"></div>
                <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-6 flex items-center gap-3">
                  <span className="w-1.5 h-6 bg-sky-500 rounded-full inline-block shadow-sm shadow-sky-500/20"></span>
                  {t("graveInfo")}
                </h2>
                <dl className="space-y-4 text-sm sm:text-base">
                  {grave.cemetery_name && (
                    <div className="flex flex-col sm:flex-row sm:gap-4 items-start">
                      <dt className="text-stone-500 dark:text-stone-400 w-28 shrink-0 font-medium">{t("cemetery")}</dt>
                      <dd className="font-semibold text-stone-800 dark:text-stone-200">{grave.cemetery_name}</dd>
                    </div>
                  )}
                  {grave.cemetery_address && (
                    <div className="flex flex-col sm:flex-row sm:gap-4 items-start">
                      <dt className="text-stone-500 dark:text-stone-400 w-28 shrink-0 font-medium">{t("address")}</dt>
                      <dd className="font-semibold text-stone-800 dark:text-stone-200">{grave.cemetery_address}</dd>
                    </div>
                  )}
                  {grave.grave_type && (
                    <div className="flex flex-col sm:flex-row sm:gap-4 items-start">
                      <dt className="text-stone-500 dark:text-stone-400 w-28 shrink-0 font-medium">{t("graveType")}</dt>
                      <dd className="font-semibold text-stone-800 dark:text-stone-200">{grave.grave_type}</dd>
                    </div>
                  )}
                  {grave.gps_lat != null && grave.gps_lng != null && (
                    <div className="flex flex-col sm:flex-row sm:gap-4 items-start mt-2">
                      <dt className="text-stone-500 dark:text-stone-400 w-28 shrink-0 font-medium hidden sm:block">{t("coordinates")}</dt>
                      <dd>
                        <a
                          href={mapUrl(grave.gps_lat, grave.gps_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-teal-100 dark:hover:bg-teal-500/20 transition-colors font-medium text-sm border border-amber-200/50 dark:border-amber-500/20"
                        >
                          <MapPin weight="duotone" className="size-4" />
                          {t("viewOnMap")}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}

            {/* QR Code */}
            <section className="glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in relative overflow-hidden group flex-1 flex flex-col items-center justify-center text-center">
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-lg mb-2">{t("qrTitle")}</h2>
              <p className="text-sm text-stone-500 dark:text-stone-400 mb-6">{t("qrDescription")}</p>
              <div className="p-3 bg-white rounded-xl shadow-sm border border-stone-100">
                <QRCodeSection url={pageUrl} name={person.full_name} />
              </div>
            </section>
          </div>

          {/* Timeline */}
          {events && events.length > 0 && (
            <section className="md:col-span-2 glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-10 hover-lift fade-in relative overflow-hidden group">
              <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl group-hover:bg-teal-500/10 transition-colors pointer-events-none"></div>
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-10 flex items-center gap-3">
                <span className="w-1.5 h-6 bg-amber-500 rounded-full inline-block shadow-sm shadow-amber-500/20"></span>
                {t("burialHistory")}
              </h2>
              <div className="relative space-y-0 pl-4 sm:pl-8 max-w-3xl">
                {/* Vertical Line */}
                <div className="absolute left-[35px] sm:left-[51px] top-6 bottom-6 w-px bg-gradient-to-b from-amber-300/50 via-stone-300/50 to-transparent dark:from-amber-600/50 dark:via-stone-700/50"></div>
                
                {events.map((ev, idx) => {
                  const EventIcon = GRAVE_EVENT_ICONS[ev.event_type as keyof typeof GRAVE_EVENT_ICONS] ?? GRAVE_EVENT_ICONS.other;
                  return (
                  <div key={ev.id} className="relative flex gap-6 pb-10 last:pb-0 group/item fade-in" style={{ animationDelay: `${idx * 150}ms` }}>
                    <div className="relative z-10 flex flex-col items-center pt-1">
                      <div className="w-10 h-10 rounded-full bg-white dark:bg-stone-800 border-2 border-amber-400 dark:border-amber-600 flex items-center justify-center text-lg flex-shrink-0 shadow-sm group-hover/item:scale-110 group-hover/item:border-amber-500 group-hover/item:shadow-amber-500/20 transition-all duration-300">
                        <EventIcon weight="duotone" className="size-5 text-amber-700 dark:text-amber-400" />
                      </div>
                    </div>
                    <div className="bg-stone-50/70 dark:bg-stone-900/50 p-5 rounded-2xl border border-stone-200/50 dark:border-stone-700/50 flex-1 hover:shadow-md transition-shadow duration-300 hover:bg-white dark:hover:bg-stone-800/80">
                      <p className="font-bold text-stone-800 dark:text-stone-100 text-base sm:text-lg">
                        {eventLabels[ev.event_type] ?? t("event")}
                      </p>
                      <p className="text-sm text-amber-600 dark:text-amber-400/90 font-semibold mt-1">
                        {formatDate(ev.event_date, locale, t("unknownDate"))}
                      </p>
                      {ev.notes && <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 mt-3 leading-relaxed">{ev.notes}</p>}
                      {ev.conducted_by && (
                        <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-4 flex items-center gap-2">
                          <span className="inline-block w-4 h-px bg-stone-300 dark:bg-stone-600"></span>
                          <span className="uppercase tracking-wider text-xs sm:text-xs font-semibold">{t("conductedBy", { name: ev.conducted_by })}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          )}


          {/* Cemetery info — name, address, GPS, image, management */}
          {cemetery && (
            <section className="md:col-span-2 glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in relative overflow-hidden">
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-4 flex items-center gap-3">
                <span className="w-1.5 h-6 bg-emerald-500 rounded-full inline-block shadow-sm shadow-emerald-500/20"></span>
                {t("cemeteryInfo")}
              </h2>
              <div className="flex flex-col sm:flex-row gap-6">
                {cemetery.image_url && (
                  <div className="sm:w-48 shrink-0">
                    <Image
                      src={cemetery.image_url}
                      alt={cemetery.name}
                      width={400}
                      height={300}
                      className="w-full h-32 sm:h-28 object-cover rounded-xl border border-stone-200/50 dark:border-stone-700/50"
                    />
                  </div>
                )}
                <dl className="flex-1 space-y-2 text-sm">
                  <div className="flex gap-3">
                    <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("cemetery")}</dt>
                    <dd className="font-semibold text-stone-800 dark:text-stone-200">{cemetery.name}</dd>
                  </div>
                  {cemetery.address && (
                    <div className="flex gap-3">
                      <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("address")}</dt>
                      <dd className="text-stone-700 dark:text-stone-300">{cemetery.address}</dd>
                    </div>
                  )}
                  {cemetery.gps_lat != null && cemetery.gps_lng != null && (
                    <div className="flex gap-3">
                      <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("coordinates")}</dt>
                      <dd>
                        <a
                          href={mapUrl(cemetery.gps_lat, cemetery.gps_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 text-xs font-medium border border-emerald-200/50"
                        >
                          <MapPin weight="duotone" className="size-4" />
                          {t("viewOnMap")}
                        </a>
                      </dd>
                    </div>
                  )}
                  {cemetery.manager_name && (
                    <div className="flex gap-3">
                      <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("manager")}</dt>
                      <dd className="text-stone-700 dark:text-stone-300">{cemetery.manager_name}</dd>
                    </div>
                  )}
                  {cemetery.manager_phone && (
                    <div className="flex gap-3">
                      <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("managerPhone")}</dt>
                      <dd className="text-stone-700 dark:text-stone-300">{cemetery.manager_phone}</dd>
                    </div>
                  )}
                  {cemetery.description && (
                    <div className="flex gap-3">
                      <dt className="text-stone-500 dark:text-stone-400 w-32 shrink-0 font-medium">{t("notes")}</dt>
                      <dd className="text-stone-700 dark:text-stone-300 whitespace-pre-wrap">{cemetery.description}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </section>
          )}
          {/* Grave size + shape info */}
          {(grave.grave_size || grave.grave_shape) && (
            <section className="md:col-span-2 glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in">
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-4 flex items-center gap-3">
                <span className="w-1.5 h-6 bg-teal-500 rounded-full inline-block shadow-sm shadow-teal-500/20"></span>
                {t("graveSpecs")}
              </h2>
              <div className="flex flex-wrap gap-3">
                {grave.grave_size && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-900/30 border border-teal-200/60 dark:border-teal-700/50 text-sm text-teal-800 dark:text-teal-200">
                    <Ruler weight="duotone" className="size-4" /> {t("graveSize")}: {grave.grave_size}
                  </span>
                )}
                {grave.grave_shape && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-900/30 border border-teal-200/60 dark:border-teal-700/50 text-sm text-teal-800 dark:text-teal-200">
                    <Shapes weight="duotone" className="size-4" /> {t("graveShape")}: {grave.grave_shape}
                  </span>
                )}
              </div>
            </section>
          )}

          {/* Online tributes — incense/candle, flowers, condolence messages.
              Only for the deceased: prepared tombs are left blank
              and cannot be interacted with online. */}
          {!grave.is_prepared && (
            <section className="md:col-span-2 glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-8 hover-lift fade-in">
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-4 flex items-center gap-3">
                <span className="w-1.5 h-6 bg-amber-500 rounded-full inline-block shadow-sm shadow-amber-500/20"></span>
                {t("tributes")}
              </h2>
              <GuestVisit graveId={grave.id} who={person.full_name} occasion={occasion} />
            </section>
          )}

          {/* Photos */}
          {photos && photos.length > 0 && (
            <section className="md:col-span-2 glass-panel bg-white/80 dark:bg-stone-900/80 rounded-2xl p-6 md:p-10 hover-lift fade-in relative overflow-hidden group">
              <h2 className="font-serif font-bold text-stone-800 dark:text-stone-100 text-xl mb-6 flex items-center gap-3">
                <span className="w-1.5 h-6 bg-emerald-500 rounded-full inline-block shadow-sm shadow-emerald-500/20"></span>
                {t("gravePhotos")}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {photos.map((photo) => {
                  const src = /^(https?:\/)?\//.test(photo.storage_path)
                    ? photo.storage_path
                    : getStorage().getPublicUrl("grave-photos", photo.storage_path);
                  return (
                    <div key={photo.id} className="aspect-square rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-800 border border-stone-200/50 dark:border-stone-700/50 group/photo relative shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 cursor-pointer">
                      <Image
                        src={src}
                        alt={photo.caption ?? t("gravePhotoAlt")}
                        width={400}
                        height={400}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover/photo:scale-105"
                      />
                      {photo.caption && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 opacity-0 group-hover/photo:opacity-100 transition-opacity duration-300 text-center">
                          <span className="text-white text-xs font-medium drop-shadow-sm">{photo.caption}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

        </div>

        {/* Footer */}
        <footer className="text-center text-sm font-medium text-stone-500 dark:text-stone-500 mt-16 pb-8 fade-in flex items-center justify-center gap-2">
          <span>{t("createdBy")}</span>
          <Link href="/" className="text-amber-600 dark:text-amber-500 hover:text-teal-700 dark:hover:text-teal-400 hover:underline underline-offset-4 transition-colors">
            Gia Tộc Số
          </Link>
        </footer>
      </div>
    </div>
  );
}
