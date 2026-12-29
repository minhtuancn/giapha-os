// app/admin/bots/page.tsx
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import {Robot, ArrowClockwise} from "@phosphor-icons/react/ssr"
import { retryReminderLog, toggleBotActive } from "./actions";
import { getLocale, getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AdminBotsPage() {
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const isAdmin = await getIsAdmin();
  if (!isAdmin) redirect("/dashboard");

  const db = getDb();
  const now = new Date();
  const since7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [{ data: bots }, { data: failedLogs }] = await Promise.all([
    db.from("branch_bots")
      .select("id, platform, branch_id, is_active, created_at")
      .execute(),
    db.from("reminder_logs")
      .select("id, branch_bot_id, status, error_message, sent_at, reminder_type")
      .eq("status", "failed")
      .gte("sent_at", since7d)
      .execute(),
  ]);

  // Count failures per bot
  const failureCount = new Map<string, number>();
  for (const log of failedLogs ?? []) {
    const { branch_bot_id: botId } = log as { branch_bot_id: string | null };
    if (botId) {
      failureCount.set(botId, (failureCount.get(botId) ?? 0) + 1);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Robot weight="duotone" className="size-6 text-orange-600 dark:text-orange-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("bots.title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5 dark:text-stone-400">{t("bots.description")}</p>
        </div>
      </div>

      {/* Bots List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide dark:text-stone-200">
          {t("bots.registered", { count: (bots ?? []).length })}
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden dark:border-stone-700 dark:bg-stone-800">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.platform")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.branch")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.status")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.failures")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.created")}</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600 dark:text-stone-300">{t("bots.columns.toggle")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
              {(bots ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-stone-500 dark:text-stone-400">
                    {t("bots.empty")}
                  </td>
                </tr>
              )}
              {(bots ?? []).map((b) => {
                const bot = b as {
                  id: string;
                  platform: string;
                  branch_id: string | null;
                  is_active: boolean;
                  created_at: string;
                };
                const failures = failureCount.get(bot.id) ?? 0;
                return (
                  <tr key={bot.id} className="hover:bg-stone-50 transition-colors dark:hover:bg-stone-700">
                    <td className="px-4 py-3 font-medium text-stone-800 capitalize dark:text-stone-100">
                      {bot.platform}
                    </td>
                    <td className="px-4 py-3 text-stone-500 font-mono text-xs dark:text-stone-400">
                      {bot.branch_id ? `${bot.branch_id.slice(0, 8)}…` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${bot.is_active ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-400"}`}>
                        {bot.is_active ? t("bots.status.active") : t("bots.status.inactive")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {failures > 0 ? (
                        <span className="text-rose-600 font-semibold dark:text-rose-400">{failures}</span>
                      ) : (
                        <span className="text-stone-500 dark:text-stone-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500 dark:text-stone-400">
                      {new Date(bot.created_at).toLocaleDateString(locale)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await toggleBotActive(bot.id, !bot.is_active);
                      }}>
                        <button
                          type="submit"
                          className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                            bot.is_active
                              ? "border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-900/30"
                              : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                          }`}
                        >
                          {bot.is_active ? t("bots.deactivate") : t("bots.activate")}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Failed Reminders */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 uppercase tracking-wide dark:text-stone-200">
          {t("bots.failedReminders", { count: (failedLogs ?? []).length })}
        </h2>
        <div className="rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden dark:border-stone-700 dark:bg-stone-800">
          <table className="w-full text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 dark:bg-stone-800/60 dark:border-stone-700">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.failureColumns.id")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.failureColumns.eventType")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.failureColumns.error")}</th>
                <th className="px-4 py-3 text-left font-medium text-stone-600 dark:text-stone-300">{t("bots.failureColumns.failedAt")}</th>
                <th className="px-4 py-3 text-right font-medium text-stone-600 dark:text-stone-300">{t("bots.failureColumns.retry")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-700">
              {(failedLogs ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-500 dark:text-stone-400">
                    {t("bots.noFailures")}
                  </td>
                </tr>
              )}
              {(failedLogs ?? []).map((log) => {
                const l = log as {
                  id: string;
                  reminder_type: string;
                  error_message: string | null;
                  sent_at: string;
                };
                return (
                  <tr key={l.id} className="hover:bg-stone-50 transition-colors dark:hover:bg-stone-700">
                    <td className="px-4 py-3 font-mono text-xs text-stone-500 dark:text-stone-400">
                      {l.id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-3 text-stone-700 capitalize dark:text-stone-200">{l.reminder_type}</td>
                    <td className="px-4 py-3 text-rose-600 text-xs max-w-xs truncate dark:text-rose-400">
                      {l.error_message ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-stone-500 dark:text-stone-400">
                      {new Date(l.sent_at).toLocaleString(locale)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <form action={async () => {
                        "use server";
                        await retryReminderLog(l.id);
                      }}>
                        <button
                          type="submit"
                          className="flex items-center gap-1.5 ml-auto rounded-lg border border-teal-200 px-2.5 py-1 text-xs text-teal-700 hover:bg-teal-50 transition-colors dark:border-teal-800 dark:text-teal-300 dark:hover:bg-teal-900/30"
                        >
                          <ArrowClockwise className="size-3" />
                          {t("bots.retry")}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
