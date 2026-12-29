import { getTranslations } from "next-intl/server";
import CountryMap from "@/components/graves/CountryMap";
import MapScope from "@/components/graves/MapScope";
import { loadCountryVisits } from "@/lib/graves/country";

/** Visits in every province, of all families together: only numbers. */
export default async function CountryVisitsPage() {
  const [t, visits] = await Promise.all([getTranslations("graveCare"), loadCountryVisits()]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div>
          <h1 className="title">{t("countryTitle")}</h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{t("countryNote")}</p>
        </div>
        <MapScope current="country" />
      </header>
      <CountryMap visits={visits} />
    </main>
  );
}
