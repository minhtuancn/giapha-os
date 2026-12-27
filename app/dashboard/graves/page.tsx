import { getTranslations } from "next-intl/server";
import GravesOverviewClient from "@/components/graves/GravesOverviewClient";
import { nextThanhMinh } from "@/lib/calendar/thanhMinh";
import { loadGravesOverview } from "@/lib/graves/load";
import { daysBetween, isoDay } from "@/lib/graves/overview";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export default async function GravesPage() {
  const [t, overview, { canEdit }] = await Promise.all([
    getTranslations("graveCare"),
    loadGravesOverview(),
    getFamilyPermissions(),
  ]);
  const today = new Date();
  const thanhMinh = nextThanhMinh(today);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("title")}</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("description")}</p>
      </header>
      <GravesOverviewClient {...overview} canEdit={canEdit} thanhMinh={{ date: isoDay(thanhMinh), daysUntil: daysBetween(today, thanhMinh) }} />
    </main>
  );
}
