import Link from "next/link";
import { getTranslations } from "next-intl/server";
import Cemetery3D from "@/components/graves/Cemetery3D";
import { loadGravesOverview, loadRecentVisits } from "@/lib/graves/load";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

export default async function Cemetery3DPage({ searchParams }: { searchParams: Promise<{ grave?: string; cemetery?: string }> }) {
  const [t, { grave, cemetery }, { graves, cemeteries }, { canEdit }, familyId] = await Promise.all([
    getTranslations("graveCare"),
    searchParams,
    loadGravesOverview(),
    getFamilyPermissions(),
    getActiveFamilyId(),
  ]);
  const recent = familyId ? await loadRecentVisits(familyId, graves.map(({ id }) => id)) : [];

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("sceneTitle")}</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("sceneDescription")}</p>
      </header>
      {familyId && graves.length > 0 ? (
        <Cemetery3D familyId={familyId} recent={recent} graves={graves} canEdit={canEdit} cemeteries={cemeteries} initialCemeteryId={cemetery} initialGraveId={graves.some(({ id }) => id === grave) ? grave : undefined} />
      ) : (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-900">
          <p className="text-stone-600 dark:text-stone-300">{t("noGraves")}</p>
          <Link href="/dashboard/graves" className="btn-primary mt-4 min-h-11">
            {t("goToOverview")}
          </Link>
        </div>
      )}
    </main>
  );
}
