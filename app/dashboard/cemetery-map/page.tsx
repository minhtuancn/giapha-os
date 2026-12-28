import { getTranslations } from "next-intl/server";
import CemeteryMap from "@/components/graves/CemeteryMap";
import { loadGravesOverview } from "@/lib/graves/load";

export default async function CemeteryMapPage({ searchParams }: { searchParams: Promise<{ grave?: string }> }) {
  const [t, { grave }, { graves, cemeteries }] = await Promise.all([getTranslations("graves"), searchParams, loadGravesOverview()]);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("cemeteryMapTitle")}</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("cemeteryMapDescription")}</p>
      </header>
      <CemeteryMap graves={graves} cemeteries={cemeteries} initialGraveId={grave} />
    </main>
  );
}
