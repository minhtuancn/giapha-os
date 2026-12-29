"use client";

import {CheckCircle, XCircle, Clock, Warning} from "@phosphor-icons/react"
import { useLocale, useTranslations } from "next-intl";

interface ReminderLog {
  id: string;
  reminder_type: string | null;
  subject_id: string | null;
  days_before: number | null;
  scheduled_date: string | null;
  sent_at: string | null;
  status: string | null;
  error_message: string | null;
  branch_bot_id: string | null;
  branch_bots?: { platform: string | null; branch_id: string | null } | { platform: string | null; branch_id: string | null }[] | null;
}

interface Props {
  logs: ReminderLog[];
}

const STATUS_ICON = {
  sent: <CheckCircle weight="duotone" className="size-4 text-emerald-600 dark:text-emerald-400" />,
  failed: <XCircle weight="duotone" className="size-4 text-rose-600 dark:text-rose-400" />,
  pending: <Clock weight="duotone" className="size-4 text-amber-500" />,
};

const TYPE_LABEL_KEYS: Record<string, string> = {
  anniversary_7: "reminderLogs.types.anniversary7",
  anniversary_3: "reminderLogs.types.anniversary3",
  anniversary_1: "reminderLogs.types.anniversary1",
  anniversary_0: "reminderLogs.types.anniversary0",
  event: "reminderLogs.types.event",
  birthday: "reminderLogs.types.birthday",
};

const STATUS_LABEL_KEYS: Record<string, string> = {
  sent: "reminderLogs.statuses.sent",
  failed: "reminderLogs.statuses.failed",
  pending: "reminderLogs.statuses.pending",
};

function formatDate(iso: string | null, locale: string, emptyValue: string): string {
  if (!iso) return emptyValue;
  return new Date(iso).toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ReminderLogsTable({ logs }: Props) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const emptyValue = t("common.emptyValue");
  if (logs.length === 0) {
    return (
      <div className="py-16 text-center">
        <Warning weight="duotone" className="size-8 text-stone-300 mx-auto mb-2" />
        <p className="text-stone-500 text-sm dark:text-stone-400">{t("reminderLogs.empty")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="table-cards w-full text-sm">
        <thead>
          <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-xs text-stone-500 dark:text-stone-400 uppercase tracking-wide">
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.statusLabel")}</th>
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.type")}</th>
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.platform")}</th>
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.scheduledDate")}</th>
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.sentAt")}</th>
            <th className="px-4 py-2.5 text-left">{t("reminderLogs.error")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-50 dark:divide-stone-800">
          {logs.map((log) => (
            <tr key={log.id} className="hover:bg-stone-50/50 dark:hover:bg-stone-800/50 transition-colors">
              <td data-label={t("reminderLogs.statusLabel")} className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  {STATUS_ICON[log.status as keyof typeof STATUS_ICON] ?? (
                    <Clock weight="duotone" className="size-4 text-stone-500 dark:text-stone-400" />
                  )}
                  <span
                    className={
                      log.status === "sent"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : log.status === "failed"
                          ? "text-rose-700 dark:text-rose-300"
                          : "text-amber-700 dark:text-amber-300"
                    }
                  >
                    {log.status
                      ? STATUS_LABEL_KEYS[log.status]
                        ? t(STATUS_LABEL_KEYS[log.status])
                        : log.status
                      : emptyValue}
                  </span>
                </div>
              </td>
              <td data-label={t("reminderLogs.type")} className="px-4 py-3 text-stone-700 dark:text-stone-200">
                {log.reminder_type
                  ? TYPE_LABEL_KEYS[log.reminder_type]
                    ? t(TYPE_LABEL_KEYS[log.reminder_type])
                    : log.reminder_type
                  : emptyValue}
                {log.days_before !== null && (
                  <span className="ml-1.5 text-xs text-stone-500 dark:text-stone-400">
                    {t("reminderLogs.daysBefore", { days: log.days_before })}
                  </span>
                )}
              </td>
              <td data-label={t("reminderLogs.platform")} className="px-4 py-3">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-700 capitalize dark:bg-teal-900/30 dark:text-teal-300">
                  {(Array.isArray(log.branch_bots) ? log.branch_bots[0] : log.branch_bots)?.platform ?? emptyValue}
                </span>
              </td>
              <td data-label={t("reminderLogs.scheduledDate")} className="px-4 py-3 text-stone-600 dark:text-stone-300">
                {log.scheduled_date ?? emptyValue}
              </td>
              <td data-label={t("reminderLogs.sentAt")} className="px-4 py-3 text-stone-500 dark:text-stone-400 text-xs">
                {formatDate(log.sent_at, locale, emptyValue)}
              </td>
              <td data-label={t("reminderLogs.error")} className="px-4 py-3 max-w-xs">
                {log.error_message ? (
                  <span className="text-xs text-rose-600 truncate block dark:text-rose-400" title={log.error_message}>
                    {log.error_message}
                  </span>
                ) : (
                  <span className="text-stone-300">{emptyValue}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
