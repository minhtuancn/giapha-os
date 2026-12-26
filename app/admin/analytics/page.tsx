// app/admin/analytics/page.tsx
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import {ChartBar} from "@phosphor-icons/react/ssr"
import AnalyticsClient from "./AnalyticsClient";
import { getDb } from "@/lib/db";
import { groupByDay, groupByMonth } from "@/lib/analytics/grouping";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const t = await getTranslations("admin");
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const now = new Date();
  const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const since12m = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: aiRows }, { data: userRows }, { data: reminderRows }, { data: familyRows }] =
    await Promise.all([
      db.from("ai_usage_events").select("created_at").gte("created_at", since30d).execute(),
      db.from("profiles").select("created_at").gte("created_at", since12m).execute(),
      db.from("reminder_logs").select("status").gte("sent_at", since30d).execute(),
      db.from("families").select("created_at").gte("created_at", since12m).execute(),
    ]);

  const aiByDay = groupByDay(aiRows ?? []);
  const usersByMonth = groupByMonth(userRows ?? []);

  const reminderStatusMap: Record<string, number> = {};
  for (const row of reminderRows ?? []) {
    const s = (row as { status: string }).status;
    reminderStatusMap[s] = (reminderStatusMap[s] ?? 0) + 1;
  }
  const reminderStatus = Object.entries(reminderStatusMap).map(([name, value]) => ({
    name,
    value,
  }));

  const familiesByMonth = groupByMonth(familyRows ?? []);

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <ChartBar weight="duotone" className="size-6 text-purple-600 dark:text-purple-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("analytics.title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t("analytics.description")}
          </p>
        </div>
      </div>

      <AnalyticsClient
        data={{ aiByDay, usersByMonth, reminderStatus, familiesByMonth }}
      />
    </div>
  );
}
