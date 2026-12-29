import { getTranslations } from "next-intl/server";
import CemeteryMap from "@/components/graves/CemeteryMap";
import MapScope from "@/components/graves/MapScope";
import PlaceSuggestions from "@/components/graves/PlaceSuggestions";
import { findPlaces } from "@/lib/graves/found";
import { loadGravesOverview, loadRecentVisits, loadVisitorCounts } from "@/lib/graves/load";
import { getSites } from "@/lib/sites/server";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

export default async function CemeteryMapPage({ searchParams }: { searchParams: Promise<{ grave?: string }> }) {
  const [t, { grave }, { graves, cemeteries }, familyId, { canEdit }, sites] = await Promise.all([getTranslations("graves"), searchParams, loadGravesOverview(), getActiveFamilyId(), getFamilyPermissions(), getSites()]);
  const [recent, visiting] = familyId
    ? await Promise.all([loadRecentVisits(familyId, graves.map(({ id }) => id)), loadVisitorCounts(familyId, cemeteries.map(({ id }) => id))])
    : [[], {}];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="title">{t("cemeteryMapTitle")}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("cemeteryMapDescription")}</p>
        </div>
        <MapScope current="family" />
      </header>
      {canEdit && <PlaceSuggestions places={findPlaces(graves, cemeteries, sites)} />}
      <CemeteryMap graves={graves} cemeteries={cemeteries} recent={recent} visiting={visiting} initialGraveId={grave} />
    </main>
  );
}
