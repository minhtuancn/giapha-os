import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import CemeteryFinder from "@/components/graves/CemeteryFinder";
import CemeteryList from "@/components/graves/CemeteryList";
import SharedSites from "@/components/sites/SharedSites";
import { countGraves, getSites } from "@/lib/sites/server";
import { loadGravesOverview } from "@/lib/graves/load";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function CemeteriesPage() {
  const [t, { graves, cemeteries }, { canEdit }, sites] = await Promise.all([getTranslations("cemeteries"), loadGravesOverview(), getFamilyPermissions(), getSites()]);
  const counts = await countGraves(sites.map(({ id }) => id));
  return (
    <PageFrame title={t("title")} description={t("description")}>
      <CemeteryList cemeteries={cemeteries} graves={graves} canEdit={canEdit} />
      <SharedSites sites={sites} counts={counts} taken={cemeteries.flatMap(({ siteId }) => siteId ?? [])} canTake={canEdit} />
      <CemeteryFinder canEdit={canEdit} />
    </PageFrame>
  );
}
