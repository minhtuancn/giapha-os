import PageFrame from "@/components/PageFrame";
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
    <PageFrame title={t("cemeteryMapTitle")} description={t("cemeteryMapDescription")} actions={<MapScope current="family" />}>
      {canEdit && <PlaceSuggestions places={findPlaces(graves, cemeteries, sites)} />}
      <CemeteryMap graves={graves} cemeteries={cemeteries} recent={recent} visiting={visiting} initialGraveId={grave} />
    </PageFrame>
  );
}
