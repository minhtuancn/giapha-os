import { getDb } from "@/lib/db";
import { getIsAdmin } from "@/utils/auth/queries";
import {Bell, CheckCircle, XCircle, Clock, ArrowClockwise} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import ReminderLogsTable from "@/components/ReminderLogsTable";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("reminderLogs.metaTitle") };
}

export default async function AdminReminderLogsPage() {
  const t = await getTranslations("admin");
  if (!(await getIsAdmin())) redirect("/dashboard");

  const db = getDb();

  const { data: logs } = await db
    .from("reminder_logs")
    .select(`
      id,
      reminder_type,
      subject_id,
      days_before,
      scheduled_date,
      sent_at,
      status,
      error_message,
      branch_bot_id,
      branch_bots (
        platform,
        branch_id
      )
    `)
    .order("sent_at", { ascending: false })
    .limit(200)
    .execute();

  const { count: totalSent } = await db
    .from("reminder_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .execute();

  const { count: totalFailed } = await db
    .from("reminder_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "failed")
    .execute();

  const { count: totalPending } = await db
    .from("reminder_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending")
    .execute();

  return (
    <div className="max-w-5xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Bell weight="duotone" className="size-6 text-orange-600 dark:text-orange-400" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">{t("reminderLogs.title")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
            {t("reminderLogs.description")}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 dark:bg-emerald-900/30 dark:border-emerald-800">
          <CheckCircle weight="duotone" className="size-5 text-emerald-600 shrink-0 dark:text-emerald-400" />
          <div>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{totalSent ?? 0}</p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400">{t("reminderLogs.status.sent")}</p>
          </div>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center gap-3 dark:bg-rose-900/30 dark:border-rose-800">
          <XCircle weight="duotone" className="size-5 text-rose-600 shrink-0 dark:text-rose-400" />
          <div>
            <p className="text-2xl font-bold text-rose-700 dark:text-rose-300">{totalFailed ?? 0}</p>
            <p className="text-xs text-rose-600 dark:text-rose-400">{t("reminderLogs.status.failed")}</p>
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 dark:bg-amber-900/30 dark:border-amber-800">
          <Clock weight="duotone" className="size-5 text-amber-600 shrink-0 dark:text-amber-400" />
          <div>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{totalPending ?? 0}</p>
            <p className="text-xs text-amber-600 dark:text-amber-400">{t("reminderLogs.status.pending")}</p>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between dark:border-stone-700">
          <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
            {t("reminderLogs.recentRecords")}
          </p>
          {(totalFailed ?? 0) > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              <ArrowClockwise className="size-3" />
              <span>{t("reminderLogs.failureNotice", { count: totalFailed ?? 0 })}</span>
            </div>
          )}
        </div>
        <ReminderLogsTable logs={logs ?? []} />
      </div>
    </div>
  );
}
