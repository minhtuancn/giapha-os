import { getSystemSettings } from "@/lib/settings";
import { getDb } from "@/lib/db";
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import SystemSettingsForm from "@/components/settings/SystemSettingsForm";
import {Gear} from "@phosphor-icons/react/ssr"
import { getTranslations } from "next-intl/server";

type PlanLimits = {
  free: number | null;
  pro: number | null;
  enterprise: number | null;
};

type TemplateFamilySummary = {
  id: string;
  name: string;
  slug: string;
  memberCount: number;
};

async function getPlanLimits(): Promise<PlanLimits> {
  const db = getDb();
  const { data } = await db
    .from("system_settings")
    .select("key, value")
    .in("key", ["free_plan_max_families", "pro_plan_max_families", "enterprise_plan_max_families"])
    .execute();

  const map: Record<string, number | null> = { free: 2, pro: 5, enterprise: null };
  for (const row of data ?? []) {
    const plan = row.key.replace("_plan_max_families", "") as "free" | "pro" | "enterprise";
    map[plan] = (row.value as { count: number | null }).count;
  }
  return map as PlanLimits;
}

async function getTemplateFamilies(): Promise<TemplateFamilySummary[]> {
  const db = getDb();
  const { data: families } = await db
    .from("families")
    .select("id, name, slug")
    .eq("is_template", true)
    .order("name")
    .execute();

  if (!families || families.length === 0) return [];

  const ids = families.map((f: any) => f.id);
  const { data: memberRows } = await db
    .from("family_members")
    .select("family_id")
    .in("family_id", ids)
    .execute();

  const counts = (memberRows ?? []).reduce<Record<string, number>>((acc: any, r: any) => {
    acc[r.family_id] = (acc[r.family_id] ?? 0) + 1;
    return acc;
  }, {});

  return families.map((f: any) => ({ ...f, memberCount: counts[f.id] ?? 0 }));
}

export default async function SystemSettingsPage() {
  const t = await getTranslations("admin");
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const [settings, planLimits, templateFamilies] = await Promise.all([
    getSystemSettings(),
    getPlanLimits(),
    getTemplateFamilies(),
  ]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Gear weight="duotone" className="size-6 text-stone-600 dark:text-stone-400" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
            {t("systemSettings.title")}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">
            {t("systemSettings.description")}
          </p>
        </div>
      </div>
      <SystemSettingsForm
        initialSettings={settings}
        planLimits={planLimits}
        templateFamilies={templateFamilies}
      />
    </div>
  );
}
