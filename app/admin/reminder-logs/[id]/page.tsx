import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { notFound, redirect } from "next/navigation";
import { DetailHeader, DetailSection, DetailField, DetailBreadcrumb } from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import { Bell, Calendar, AlertCircle, CheckCircle, XCircle, Clock } from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string; class: string; icon: React.ReactNode }> = {
  sent:     { label: "Đã gửi",  class: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: <CheckCircle className="size-3.5" /> },
  failed:   { label: "Thất bại", class: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",        icon: <XCircle className="size-3.5" /> },
  pending:  { label: "Chờ gửi", class: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400", icon: <Clock className="size-3.5" /> },
};

export default async function ReminderLogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");
  const { id } = await params;
  const db = getDb();
  const { data: log, error } = await db.from("reminder_logs").select("*, branch_bot(*)").eq("id", id).single();
  if (error || !log) notFound();

  const settings = await getSystemSettings();
  const scheduledDate = formatDateSync(log.scheduled_date, settings);
  const sentAt = log.sent_at ? formatDateSync(log.sent_at, settings) : "---";

  const statusCfg = STATUS_CONFIG[log.status] ?? { label: log.status, class: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400", icon: null };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <DetailBreadcrumb items={[
        { label: "Admin", href: "/admin" },
        { label: "Nhắc nhở", href: "/admin/reminder-logs" },
        { label: "Chi tiết" }
      ]} />

      <DetailHeader
        title={`Log nhắc nhở ${log.id.slice(0, 8)}`}
        subtitle="Chi tiết lịch sử gửi thông báo tự động"
        backHref="/admin/reminder-logs"
        badge={
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusCfg.class}`}>
            {statusCfg.icon}
            {statusCfg.label}
          </span>
        }
        actions={
          <div className="flex gap-2">
            <button className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm transition-colors">
              Xóa
            </button>
            <button className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm transition-colors">
              Gửi lại
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <DetailSection title="Thông tin nhắc nhở" icon={<Bell className="size-5" />}>
          <DetailField label="Loại" value={log.reminder_type} />
          <DetailField label="Nền tảng" value={log.platform.toUpperCase()} />
          <DetailField label="Ngày lên lịch" value={scheduledDate} />
          <DetailField label="Gửi trước" value={`${log.days_before} ngày`} />
        </DetailSection>

        <DetailSection title="Trạng thái gửi" icon={<Calendar className="size-5" />}>
          <DetailField label="Trạng thái" value={statusCfg.label} />
          <DetailField label="Thời gian gửi" value={sentAt} />
          {log.error_message && (
            <DetailField label="Lỗi" value={
              <span className="text-red-600 dark:text-red-400 flex items-center gap-1">
                <AlertCircle className="size-3.5 shrink-0" />
                {log.error_message}
              </span>
            } />
          )}
        </DetailSection>
      </div>

      {log.branch_bot && (
        <DetailSection title="Bot liên kết" icon={<Bell className="size-5" />}>
          <DetailField label="Bot ID" value={log.branch_bot.id} />
          <DetailField label="Nền tảng" value={log.branch_bot.platform} />
          <DetailField label="Chat ID" value={log.branch_bot.chat_id ?? "---"} />
          <DetailField label="Kích hoạt" value={log.branch_bot.is_active ? "Có" : "Không"} />
        </DetailSection>
      )}

      <DetailSection title="Thông tin đối tượng" icon={<AlertCircle className="size-5" />}>
        <DetailField label="Subject ID" value={log.subject_id} />
        <DetailField label="Branch Bot ID" value={log.branch_bot_id ?? "---"} />
      </DetailSection>
    </div>
  );
}