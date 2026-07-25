import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { notFound, redirect } from "next/navigation";
import { DetailHeader, DetailSection, DetailField, DetailBreadcrumb } from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import {Bell, CalendarDots, Warning, CheckCircle, XCircle, Clock} from "@phosphor-icons/react/ssr"
import { getTranslations } from "next-intl/server";

const STATUS_CONFIG: Record<string, { key: string; class: string; icon: React.ReactNode }> = {
  sent:     { key: "sent", class: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: <CheckCircle weight="duotone" className="size-3.5" /> },
  failed:   { key: "failed", class: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",        icon: <XCircle weight="duotone" className="size-3.5" /> },
  pending:  { key: "pending", class: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400", icon: <Clock weight="duotone" className="size-3.5" /> },
};

export default async function ReminderLogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("admin");
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");
  const { id } = await params;
  const db = getDb();
  const { data: log, error } = await db.from("reminder_logs").select("*, branch_bot(*)").eq("id", id).single();
  if (error || !log) notFound();

  const settings = await getSystemSettings();
  const scheduledDate = formatDateSync(log.scheduled_date, settings);
  const sentAt = log.sent_at ? formatDateSync(log.sent_at, settings) : "---";

  const statusCfg = STATUS_CONFIG[log.status] ?? { key: log.status, class: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400", icon: null };
  const statusLabel = STATUS_CONFIG[log.status] ? t(`reminderLogs.status.${statusCfg.key}`) : statusCfg.key;

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <DetailBreadcrumb items={[
        { label: t("reminderLogDetail.breadcrumb.admin"), href: "/admin" },
        { label: t("reminderLogDetail.breadcrumb.reminders"), href: "/admin/reminder-logs" },
        { label: t("reminderLogDetail.breadcrumb.detail") }
      ]} />

      <DetailHeader
        title={t("reminderLogDetail.title", { id: log.id.slice(0, 8) })}
        subtitle={t("reminderLogDetail.description")}
        backHref="/admin/reminder-logs"
        badge={
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusCfg.class}`}>
            {statusCfg.icon}
            {statusLabel}
          </span>
        }
        actions={
          <div className="flex gap-2">
            <button className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm transition-colors">
              {t("reminderLogDetail.delete")}
            </button>
            <button className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm transition-colors">
              {t("reminderLogDetail.resend")}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <DetailSection title={t("reminderLogDetail.sections.reminder")} icon={<Bell weight="duotone" className="size-5" />}>
          <DetailField label={t("reminderLogDetail.fields.type")} value={log.reminder_type} />
          <DetailField label={t("reminderLogDetail.fields.platform")} value={log.platform.toUpperCase()} />
          <DetailField label={t("reminderLogDetail.fields.scheduledDate")} value={scheduledDate} />
          <DetailField label={t("reminderLogDetail.fields.daysBefore")} value={t("reminderLogDetail.days", { count: log.days_before })} />
        </DetailSection>

        <DetailSection title={t("reminderLogDetail.sections.status")} icon={<CalendarDots weight="duotone" className="size-5" />}>
          <DetailField label={t("reminderLogDetail.fields.status")} value={statusLabel} />
          <DetailField label={t("reminderLogDetail.fields.sentAt")} value={sentAt} />
          {log.error_message && (
            <DetailField label={t("reminderLogDetail.fields.error")} value={
              <span className="text-red-600 dark:text-red-400 flex items-center gap-1">
                <Warning weight="duotone" className="size-3.5 shrink-0" />
                {log.error_message}
              </span>
            } />
          )}
        </DetailSection>
      </div>

      {log.branch_bot && (
        <DetailSection title={t("reminderLogDetail.sections.bot")} icon={<Bell weight="duotone" className="size-5" />}>
          <DetailField label={t("reminderLogDetail.fields.botId")} value={log.branch_bot.id} />
          <DetailField label={t("reminderLogDetail.fields.platform")} value={log.branch_bot.platform} />
          <DetailField label={t("reminderLogDetail.fields.chatId")} value={log.branch_bot.chat_id ?? "---"} />
          <DetailField label={t("reminderLogDetail.fields.active")} value={log.branch_bot.is_active ? t("common.yes") : t("common.no")} />
        </DetailSection>
      )}

      <DetailSection title={t("reminderLogDetail.sections.subject")} icon={<Warning weight="duotone" className="size-5" />}>
        <DetailField label={t("reminderLogDetail.fields.subjectId")} value={log.subject_id} />
        <DetailField label={t("reminderLogDetail.fields.branchBotId")} value={log.branch_bot_id ?? "---"} />
      </DetailSection>
    </div>
  );
}
