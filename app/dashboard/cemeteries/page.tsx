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
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("title")}</h1>
        <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{t("description")}</p>
      </header>
      <CemeteryList cemeteries={cemeteries} graves={graves} canEdit={canEdit} />
      <SharedSites sites={sites} counts={counts} taken={cemeteries.flatMap(({ siteId }) => siteId ?? [])} canTake={canEdit} />
      <CemeteryFinder canEdit={canEdit} />
    </main>
  );
}
