import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import CountryMap from "@/components/graves/CountryMap";
import MapScope from "@/components/graves/MapScope";
import { loadCountryVisits } from "@/lib/graves/country";

/** Visits in every province, of all families together: only numbers. */
export default async function CountryVisitsPage() {
  const [t, visits] = await Promise.all([getTranslations("graveCare"), loadCountryVisits()]);
  return (
    <PageFrame title={t("countryTitle")} description={t("countryNote")} actions={<MapScope current="country" />}>
      <CountryMap visits={visits} />
    </PageFrame>
  );
}
