import {
  Broom,
  Cake,
  CalendarBlank,
  CalendarHeart,
  CubeTransparent,
  EnvelopeSimple,
  Globe,
  MapPin,
  GoogleLogo,
  NavigationArrow,
  TreeStructure,
  User,
  UserCircle,
} from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getDistinctCemeteryNames } from "@/app/dashboard/members/[id]/grave/actions";
import { DetailBreadcrumb } from "@/components/detail";
import GraveQuickActions from "@/components/graves/GraveQuickActions";
import GraveSection from "@/components/graves/GraveSection";
import { FamilyVisit, type Tribute } from "@/components/graves/VisitPanel";
import { PageSection } from "@/components/PageFrame";
import Headstone3D from "@/components/graves/Headstone3D";
import TombDesigner from "@/components/graves/TombDesigner";
import { directionsUrl, formatDay, streetViewUrl } from "@/lib/graves/format";
import { buildGravesOverview } from "@/lib/graves/overview";
import { PERSON_COLUMNS } from "@/lib/graves/load";
import { occasionOf } from "@/lib/graves/occasion";
import { automaticStyle, carve, tombOf } from "@/lib/graves/tomb";
import { todayInVietnam } from "@/lib/events/day";
import { myWordFor } from "@/lib/kinship/myWord";
import { readTombOptions } from "@/lib/graves/design";
import { MARRIAGE_TYPES } from "@/lib/kinship/links";
import type { GraveRecord } from "@/types";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="mt-0.5 text-teal-700 dark:text-teal-400">
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0">
        <span className="block text-xs text-stone-500 dark:text-stone-400" aria-hidden="true">{label}</span>
        <span className="block text-sm font-medium text-stone-800 dark:text-stone-100">{children}</span>
      </dd>
    </div>
  );
}

export default async function GraveDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getScopedDb();
  const { data: record } = await db.from("grave_records").select("*").eq("id", id).maybeSingle();
  if (!record) notFound();

  const [t, tNav, tPhoto, tVisit, tLetters, { canEdit }, people, events, tributes, cemeteryNames, links, cemeteries] = await Promise.all([
    getTranslations("graveCare"),
    getTranslations("nav"),
    getTranslations("sitePhotos"),
    getTranslations("visit"),
    getTranslations("letters"),
    getFamilyPermissions(record.family_id),
    db.from("persons").select(PERSON_COLUMNS).eq("family_id", record.family_id).order("full_name").execute(),
    db.from("grave_events").select("grave_id, event_type, event_date").eq("grave_id", id).execute(),
    db.from("grave_tributes").select("*").eq("grave_id", id).execute(),
    getDistinctCemeteryNames(),
    db.from("relationships").select("type, person_a, person_b").eq("family_id", record.family_id).in("type", MARRIAGE_TYPES).execute(),
    db.from("cemeteries").select("*").eq("family_id", record.family_id).execute(),
  ]);
  const persons = people.data ?? [];
  const { graves: [grave], cemeteries: areas } = await buildGravesOverview({
    persons,
    graves: [record],
    events: events.data ?? [],
    tributes: tributes.data ?? [],
    cemeteries: cemeteries.data ?? [],
  });
  if (!grave) notFound();

  const cemetery = areas.find(({ id: areaId }) => areaId === grave.cemeteryId);
  const area = cemetery?.design;
  const own = persons.find(({ id: personId }) => personId === grave.personId);
  const spouseIds = (links.data ?? []).flatMap(({ person_a, person_b }) =>
    person_a === grave.personId ? [person_b] : person_b === grave.personId ? [person_a] : [],
  );
  // Whoever may rest beside: the spouses first, then everyone else.
  const partners = [...persons]
    .filter(({ id: personId }) => personId !== grave.personId)
    .sort((a, b) => Number(spouseIds.includes(b.id)) - Number(spouseIds.includes(a.id)))
    .map((person) => ({
      id: person.id,
      name: person.full_name,
      stoneName: carve(person).name,
      faith: carve(person).faith,
      photo: person.avatar_url || null,
      birthYear: person.birth_year,
      deathYear: person.death_year,
      prepared: !person.is_deceased,
      spouse: spouseIds.includes(person.id),
    }));

  const user = await getUser();
  const word = user && !grave.prepared ? await myWordFor(record.family_id, user.id, grave.personId) : null;
  const visits = ((tributes.data ?? []) as Array<Tribute & { created_at: string | Date }>)
    .map(({ id: visitId, kind, offering, name, message, created_at }) => ({ id: visitId, kind, offering, name, message, created_at: new Date(created_at).toISOString() }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const diedOn = own?.death_year && own.death_month && own.death_day ? new Date(own.death_year, own.death_month - 1, own.death_day) : null;
  const occasion = occasionOf({ anniversaryIn: grave.anniversary?.daysUntil ?? null, diedOn, martyr: cemetery?.kind === "martyrs" }, todayInVietnam());

  const years = grave.birthYear || grave.deathYear ? `${grave.birthYear ?? "?"} – ${grave.deathYear ?? ""}` : "";
  const dayOf = (person: { [key: string]: any }, event: "birth" | "death") =>
    [person[`${event}_day`], person[`${event}_month`], person[`${event}_year`]].filter(Boolean).join("/") || null;
  const iconClass = "size-5";

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <DetailBreadcrumb items={[{ label: tNav("graves"), href: "/dashboard/graves" }, { label: grave.name }]} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TombDesigner
          graveId={grave.id}
          tomb={tombOf(grave, t)}
          chosen={grave.styleChosen}
          automatic={automaticStyle(grave.status, area?.tomb.style)}
          options={readTombOptions(record.tomb_options)}
          areaColor={area?.tomb.color ?? null}
          ownFaith={own ? carve(own).faith : null}
          faithChosen={grave.faithChosen}
          photo={own?.avatar_url || null}
          portraitShown={record.tomb_portrait !== false}
          partnerId={grave.partner?.personId ?? null}
          partners={canEdit ? partners : []}
          canEdit={canEdit}
          fallback={
            <div className="flex h-full items-center justify-center">
              <Headstone3D name={grave.name} birthYear={grave.birthYear} deathYear={grave.deathYear} epitaph={grave.inscription} gender={grave.gender ?? undefined} isPrepared={grave.prepared} />
            </div>
          }
        />

        <section className="flex flex-col rounded-3xl border border-stone-200 bg-white p-6 dark:border-stone-700 dark:bg-stone-900">
          <h1 className="title">
            <Link href={`/dashboard/members/${grave.personId}`} className="hover:text-teal-700 hover:underline dark:hover:text-teal-300">{grave.name}</Link>
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {[grave.generation && t("generation", { number: grave.generation }), years, grave.prepared && t("preparedGrave")].filter(Boolean).join(" · ")}
          </p>
          {grave.inscription && (
            <blockquote className="mt-4 border-l-2 border-teal-600 pl-4 font-serif italic text-stone-600 dark:text-stone-300">{grave.inscription}</blockquote>
          )}

          <dl className="mt-5 grid grid-cols-1 flex-1 content-start gap-4 sm:grid-cols-2">
            {own && dayOf(own, "birth") && (
              <Fact icon={<Cake weight="duotone" className={iconClass} />} label={t("born")}>{dayOf(own, "birth")}</Fact>
            )}
            {own && !grave.prepared && (
              <Fact icon={<CalendarBlank weight="duotone" className={iconClass} />} label={t("died")}>
                {dayOf(own, "death") ?? t("anniversaryUnknown")}
                {canEdit && !grave.anniversary && (
                  <Link href={`/dashboard/members/${grave.personId}/edit`} className="mt-1 block text-teal-700 hover:underline dark:text-teal-300">
                    {t("addDeathDate")}
                  </Link>
                )}
              </Fact>
            )}
            {!grave.prepared && (
              <Fact icon={<CalendarHeart weight="duotone" className={iconClass} />} label={t("anniversary")}>
                {grave.anniversary
                  ? t("anniversaryFact", { lunar: grave.anniversary.label, solar: formatDay(grave.anniversary.date), days: grave.anniversary.daysUntil })
                  : t("anniversaryUnknown")}
              </Fact>
            )}
            <Fact icon={<Broom weight="duotone" className={iconClass} />} label={t("care")}>
              <span className={grave.careDue ? "text-amber-700 dark:text-amber-400" : ""}>
                {grave.lastCare ? t("lastCare", { date: formatDay(grave.lastCare) }) : t("neverCared")}
              </span>
            </Fact>
            <Fact icon={<MapPin weight="duotone" className={iconClass} />} label={t("cemetery")}>
              {[grave.cemetery, grave.address].filter(Boolean).join(", ") || t("unnamedCemetery")}
            </Fact>
            <Fact icon={<UserCircle weight="duotone" className={iconClass} />} label={t("caretaker")}>
              {grave.caretaker ? (
                <Link href={`/dashboard/members/${grave.caretaker.id}`} className="text-teal-700 hover:underline dark:text-teal-300">
                  {grave.caretaker.name}
                </Link>
              ) : (
                t("noCaretaker")
              )}
            </Fact>
          </dl>

          <div className="mt-6">
            {canEdit && <GraveQuickActions graveId={grave.id} />}
          </div>
          <nav aria-label={t("related")} className="mt-3 flex flex-wrap gap-2 border-t border-stone-100 pt-4 dark:border-stone-800">
            <Link href={`/dashboard/members/${grave.personId}`} className="btn min-h-11">
              <User weight="duotone" className="size-4" aria-hidden="true" />
              {t("openMember")}
            </Link>
            <Link href={`/dashboard/tree?rootId=${grave.personId}`} className="btn min-h-11">
              <TreeStructure weight="duotone" className="size-4" aria-hidden="true" />
              {tNav("tree")}
            </Link>
            <Link href={`/dashboard/graves/3d?grave=${grave.id}`} className="btn min-h-11">
              <CubeTransparent weight="duotone" className="size-4" aria-hidden="true" />
              {tNav("graves3d")}
            </Link>
            {grave.lat != null && grave.lng != null && (
              <>
                <Link href={`/dashboard/cemetery-map?grave=${grave.id}`} className="btn min-h-11">
                  <MapPin weight="duotone" className="size-4" aria-hidden="true" />
                  {t("openMap")}
                </Link>
                <a href={directionsUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11">
                  <NavigationArrow weight="duotone" className="size-4" aria-hidden="true" />
                  {t("directions")}
                </a>
                <a href={streetViewUrl(grave.lat, grave.lng)} target="_blank" rel="noopener noreferrer" className="btn min-h-11">
                  <GoogleLogo weight="duotone" className="size-4" aria-hidden="true" />
                  {tPhoto("google360")}
                </a>
              </>
            )}
            {grave.publicMemorial && (
              <Link href={`/memorial/${grave.personId}`} className="btn min-h-11">
                <Globe weight="duotone" className="size-4" aria-hidden="true" />
                {t("openMemorial")}
              </Link>
            )}
          </nav>
        </section>
      </div>

      {!grave.prepared && (
        <PageSection title={tVisit("title")}>
          <FamilyVisit graveId={grave.id} who={word ?? grave.name} occasion={occasion} tributes={visits} canEdit={canEdit} />
          <Link href={`/dashboard/graves/care?grave=${grave.id}`} className="btn mt-4 mr-2 min-h-11">
            <Broom weight="duotone" className="size-5" aria-hidden="true" />
            {t("askWorker")}
          </Link>
          <Link href={`/dashboard/members/${grave.personId}/letters`} className="btn mt-4 min-h-11">
            <EnvelopeSimple weight="duotone" className="size-5" aria-hidden="true" />
            {tLetters("open")}
          </Link>
        </PageSection>
      )}

      <section className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-700 dark:bg-stone-900">
        <h2 className="mb-4 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{t("record")}</h2>
        <GraveSection
          key={`${grave.lastCare}`}
          personId={grave.personId}
          initialRecord={record as GraveRecord}
          role={canEdit ? "editor" : "member"}
          persons={canEdit ? persons.map(({ id: personId, full_name }) => ({ id: personId, full_name })) : []}
          cemeteryNames={cemeteryNames}
          isDeceased={!grave.prepared}
        />
      </section>
    </main>
  );
}
