import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import { redirect } from "next/navigation";
import Link from "next/link";
import {ClockCounterClockwise} from "@phosphor-icons/react/ssr"
import { getLocale, getTranslations } from "next-intl/server";

const PAGE_SIZE = 25;

const ACTION_BADGE: Record<string, string> = {
  create: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  update: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  delete: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

interface AuditLogEntry {
  id: string;
  person_id: string | null;
  person_name: string | null;
  action: string;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  changed_by_email: string | null;
  changed_at: string;
}

interface PageProps {
  searchParams: Promise<{
    page?: string;
    action?: string;
    person?: string;
  }>;
}

export default async function AuditHistoryPage({ searchParams }: PageProps) {
  const t = await getTranslations("history");
  const locale = await getLocale();
  const { isAdmin } = await getFamilyPermissions();

  if (!isAdmin) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page ?? "1", 10));
  const actionFilter = params.action ?? "";
  const personFilter = params.person ?? "";

  const db = await getActiveFamilyDb();

  let query = db
    .from("audit_log")
    .select("*", { count: "exact" })
    .order("changed_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (actionFilter) {
    query = query.eq("action", actionFilter);
  }

  if (personFilter) {
    query = query.ilike("person_name", `%${personFilter}%`);
  }

  const { data: logs, count, error } = await query.execute();

  if (error) {
    console.error("Error fetching audit logs:", error);
  }

  const entries = (logs ?? []) as AuditLogEntry[];
  const totalPages = Math.ceil((count ?? 0) / PAGE_SIZE);

  const shown = (value: string) => (value === "true" ? t("yes") : value === "male" || value === "female" ? t(`gender.${value}`) : value);
  const buildUrl = (overrides: Record<string, string | number>) => {
    const p = new URLSearchParams();
    if (actionFilter) p.set("action", actionFilter);
    if (personFilter) p.set("person", personFilter);
    p.set("page", String(page));
    Object.entries(overrides).forEach(([k, v]) => {
      if (v === "") p.delete(k);
      else p.set(k, String(v));
    });
    return `/dashboard/history?${p.toString()}`;
  };

  return (
    <main className="flex-1 overflow-auto bg-stone-50/50 flex flex-col pt-8 relative w-full dark:bg-stone-800/60">
      <div className="max-w-7xl mx-auto px-4 pb-8 sm:px-6 lg:px-8 w-full relative z-10">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="title flex items-center gap-2">
              <ClockCounterClockwise weight="duotone" className="size-6 text-stone-600 dark:text-stone-300" />
              {t("title")}
            </h1>
            <p className="text-stone-500 mt-2 text-sm sm:text-base dark:text-stone-400">
              {t("description")}
            </p>
          </div>
        </div>

        {/* Filters */}
        <form
          method="GET"
          action="/dashboard/history"
          className="mb-6 flex flex-wrap gap-3 items-end"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="person" className="text-xs font-medium text-stone-500 uppercase tracking-wide dark:text-stone-400">
              {t("memberSearch")}
            </label>
            <input
              id="person"
              name="person"
              type="text"
              defaultValue={personFilter}
              placeholder={t("memberPlaceholder")}
              className="px-3 py-2 text-sm border border-stone-200 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-transparent min-w-[180px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="action" className="text-xs font-medium text-stone-500 uppercase tracking-wide dark:text-stone-400">
              {t("actionType")}
            </label>
            <select
              id="action"
              name="action"
              defaultValue={actionFilter}
              className="px-3 py-2 text-sm border border-stone-200 dark:border-stone-700 rounded-lg bg-white dark:bg-stone-800 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-transparent"
            >
              <option value="">{t("all")}</option>
              <option value="create">{t("actions.create")}</option>
              <option value="update">{t("actions.update")}</option>
              <option value="delete">{t("actions.delete")}</option>
            </select>
          </div>
          <input type="hidden" name="page" value="1" />
          <button
            type="submit"
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
          >
            {t("filter")}
          </button>
          {(actionFilter || personFilter) && (
            <Link
              href="/dashboard/history"
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-medium rounded-lg transition-colors dark:bg-stone-700 dark:hover:bg-stone-600 dark:text-stone-200"
            >
              {t("clearFilters")}
            </Link>
          )}
        </form>

        {/* Table */}
        <div className="bg-white dark:bg-stone-800 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm overflow-hidden">
          {entries.length === 0 ? (
            <div className="py-20 text-center text-stone-500 dark:text-stone-400">
              <ClockCounterClockwise weight="duotone" className="size-12 mx-auto mb-3 opacity-30" />
              <p className="text-base font-medium">{t("empty")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-cards w-full text-sm">
                <thead className="bg-stone-50 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-700">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.member")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.action")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.field")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.oldToNew")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.actor")}</th>
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">{t("columns.time")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-stone-50/60 transition-colors dark:hover:bg-stone-700/60">
                      <td data-label={t("columns.member")} className="px-4 py-3 font-medium text-stone-800 dark:text-stone-100">
                        {entry.person_name ? (
                          entry.person_id ? (
                            <Link
                              href={`/dashboard/members/${entry.person_id}`}
                              className="text-amber-700 hover:underline dark:text-amber-300"
                            >
                              {entry.person_name}
                            </Link>
                          ) : (
                            <span>{entry.person_name}</span>
                          )
                        ) : (
                          <span className="text-stone-500 dark:text-stone-400 italic">—</span>
                        )}
                      </td>
                      <td data-label={t("columns.action")} className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${ACTION_BADGE[entry.action] ?? "bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-200"}`}
                        >
                          {entry.action === "create"
                            ? t("actions.create")
                            : entry.action === "update"
                              ? t("actions.update")
                              : entry.action === "delete"
                                ? t("actions.delete")
                                : entry.action}
                        </span>
                      </td>
                      <td data-label={t("columns.field")} className="px-4 py-3 text-stone-600 dark:text-stone-300">
                        {entry.field_changed ? (t.has(`fields.${entry.field_changed}`) ? t(`fields.${entry.field_changed}`) : entry.field_changed) : <span className="text-stone-300">—</span>}
                      </td>
                      <td data-label={t("columns.oldToNew")} className="px-4 py-3 text-stone-600 max-w-xs dark:text-stone-300">
                        {entry.old_value || entry.new_value ? (
                          <span className="flex items-center gap-1 flex-wrap">
                            {entry.old_value && (
                              <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded text-xs break-words dark:bg-red-900/30 dark:text-red-300">
                                {shown(entry.old_value)}
                              </span>
                            )}
                            {entry.old_value && entry.new_value && (
                              <span className="text-stone-500 dark:text-stone-400">→</span>
                            )}
                            {entry.new_value && (
                              <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded text-xs break-words dark:bg-green-900/30 dark:text-green-300">
                                {shown(entry.new_value)}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-stone-300">—</span>
                        )}
                      </td>
                      <td data-label={t("columns.actor")} className="px-4 py-3 text-stone-500 text-xs dark:text-stone-400">
                        {entry.changed_by_email ?? <span className="text-stone-300">—</span>}
                      </td>
                      <td data-label={t("columns.time")} className="px-4 py-3 text-stone-500 text-xs whitespace-nowrap dark:text-stone-400">
                        {new Date(entry.changed_at).toLocaleString(locale, {
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between gap-4">
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t("pageSummary", { page, totalPages, count: count ?? 0 })}
            </p>
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link
                  href={buildUrl({ page: page - 1 })}
                  className="px-3 py-1.5 text-sm font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg hover:bg-stone-50 transition-colors dark:hover:bg-stone-700"
                >
                  {t("previous")}
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={buildUrl({ page: page + 1 })}
                  className="px-3 py-1.5 text-sm font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg hover:bg-stone-50 transition-colors dark:hover:bg-stone-700"
                >
                  {t("next")}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
