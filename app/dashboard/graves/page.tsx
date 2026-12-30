import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import GravesOverviewClient from "@/components/graves/GravesOverviewClient";
import { nextThanhMinh } from "@/lib/calendar/thanhMinh";
import PlaceSuggestions from "@/components/graves/PlaceSuggestions";
import { findPlaces } from "@/lib/graves/found";
import { loadGravesOverview } from "@/lib/graves/load";
import { daysBetween, isoDay } from "@/lib/graves/overview";
import { getSites } from "@/lib/sites/server";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function GravesPage() {
  const [t, overview, { canEdit }, sites] = await Promise.all([
    getTranslations("graveCare"),
    loadGravesOverview(),
    getFamilyPermissions(),
    getSites(),
  ]);
  const today = new Date();
  const thanhMinh = nextThanhMinh(today);

  return (
    <PageFrame title={t("title")} description={t("description")}>
      {canEdit && <PlaceSuggestions places={findPlaces(overview.graves, overview.cemeteries, sites)} />}
      <GravesOverviewClient {...overview} canEdit={canEdit} thanhMinh={{ date: isoDay(thanhMinh), daysUntil: daysBetween(today, thanhMinh) }} />
    </PageFrame>
  );
}
