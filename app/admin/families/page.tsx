// app/admin/families/page.tsx
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import {TreeEvergreen, Trash} from "@phosphor-icons/react/ssr"
import { forceDeleteFamily, toggleFamilyTemplate, setFamilyStatus } from "./actions";
import FamilyPlanActions from "@/components/FamilyPlanActions";
import { getLocale, getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  active:    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  suspended: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  deleted:   "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
};

export default async function AdminFamiliesPage({ searchParams }: PageProps) {
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const params = await searchParams;
  const statusFilter = params.status ?? "active";

  const db = getDb();

  const [{ data: families }, { data: personCounts }, { data: subs }] = await Promise.all([
    db.from("families")
      .select("id, name, slug, status, is_template, created_at")
      .eq("status", statusFilter)
      .execute(),
    db.from("persons")
      .select("id, family_id")
      .execute(),
    db.from("subscriptions")
      .select("family_id, plan")
      .execute(),
  ]);

  // Plan per family (subscriptions.family_id -> plan)
  const planMap = new Map<string, string>();
  for (const s of subs ?? []) {
    const row = s as { family_id: string | null; plan: string };
    if (row.family_id) planMap.set(row.family_id, row.plan);
  }

  // Count persons per family
  const countMap = new Map<string, number>();
  for (const p of personCounts ?? []) {
    const row = p as { id: string; family_id: string };
    countMap.set(row.family_id, (countMap.get(row.family_id) ?? 0) + 1);
  }

  const rows = (families ?? []).map(
    (f: {
      id: string;
      name: string;
      slug: string;
      status: string;
      is_template: boolean;
      created_at: string;
    }) => ({
      ...f,
      memberCount: countMap.get(f.id) ?? 0,
      plan: planMap.get(f.id) ?? "free",
    }),
  );

  const STATUS_TABS = ["active", "suspended", "deleted"];

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <TreeEvergreen weight="duotone" className="size-6 text-emerald-600 dark:text-emerald-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("families.title")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">{t("families.description")}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-1 w-fit">
        {STATUS_TABS.map((s) => (
          <a
            key={s}
            href={`/admin/families?status=${s}`}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all capitalize ${
              statusFilter === s
                ? "bg-white shadow-sm text-stone-900 dark:bg-stone-800 dark:text-stone-100"
                : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100"
            }`}
          >
            {t(`families.status.${s}`)}
          </a>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-sm overflow-hidden">
        <table className="table-cards w-full text-sm">
          <thead className="bg-stone-50 dark:bg-stone-800 border-b border-stone-200 dark:border-stone-700">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.name")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.slug")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.members")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("subscription.plan")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.status")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.template")}</th>
              <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-400">{t("families.columns.created")}</th>
              <th className="px-4 py-3 text-right font-medium text-stone-600 dark:text-stone-400">{t("families.columns.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-stone-500 dark:text-stone-400">
                  {t("families.empty")}
                </td>
              </tr>
            )}
            {rows.map((f) => (
              <tr key={f.id} className="hover:bg-stone-50 dark:hover:bg-stone-700/50 transition-colors">
                <td data-label={t("families.columns.name")} className="px-4 py-3 font-medium text-stone-800 dark:text-stone-100">{f.name}</td>
                <td data-label={t("families.columns.slug")} className="px-4 py-3 text-stone-500 font-mono text-xs dark:text-stone-400">{f.slug}</td>
                <td data-label={t("families.columns.members")} className="px-4 py-3 text-stone-700 dark:text-stone-200">{f.memberCount}</td>
                <td data-label={t("subscription.plan")} className="px-4 py-3"><FamilyPlanActions familyId={f.id} plan={f.plan} /></td>
                <td data-label={t("families.columns.status")} className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[f.status] ?? "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200"}`}>
                    {t(`families.status.${f.status}`)}
                  </span>
                </td>
                <td data-label={t("families.columns.template")} className="px-4 py-3">
                  <form action={async () => {
                    "use server";
                    await toggleFamilyTemplate(f.id, !f.is_template);
                  }}>
                    <button
                      type="submit"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                        f.is_template
                          ? "bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:hover:bg-purple-900/50"
                          : "bg-stone-100 text-stone-500 hover:bg-stone-200 dark:bg-stone-700 dark:text-stone-400 dark:hover:bg-stone-600"
                      }`}
                    >
                      {f.is_template ? t("families.yes") : t("families.no")}
                    </button>
                  </form>
                </td>
                <td data-label={t("families.columns.created")} className="px-4 py-3 text-stone-500 dark:text-stone-400">
                  {new Date(f.created_at).toLocaleDateString(locale)}
                </td>
                <td data-label={t("families.columns.actions")} className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {f.status === "active" && (
                      <form action={async () => {
                        "use server";
                        await setFamilyStatus(f.id, "suspended");
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-amber-200 px-2.5 py-1 text-xs text-amber-700 hover:bg-teal-50 transition-colors dark:border-amber-800 dark:text-amber-300 dark:hover:bg-teal-900/30"
                        >
                          {t("families.suspend")}
                        </button>
                      </form>
                    )}
                    {f.status === "suspended" && (
                      <form action={async () => {
                        "use server";
                        await setFamilyStatus(f.id, "active");
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-emerald-200 px-2.5 py-1 text-xs text-emerald-700 hover:bg-emerald-50 transition-colors dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                        >
                          {t("families.restore")}
                        </button>
                      </form>
                    )}
                    {f.status !== "deleted" && (
                      <form action={async () => {
                        "use server";
                        await forceDeleteFamily(f.id);
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-rose-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 transition-colors dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-900/30"
                          title={t("families.forceDelete")}
                        >
                          <Trash weight="duotone" className="size-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
