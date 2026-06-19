import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { notFound, redirect } from "next/navigation";
import { DetailHeader, DetailSection, DetailField, DetailBreadcrumb } from "@/components/detail";
import { getSystemSettings } from "@/lib/settings";
import { formatDateSync } from "@/utils/format";
import { CreditCard, Calendar, Activity, ShieldCheck, Clock } from "lucide-react";

export default async function SubscriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");
  const { id } = await params;
  const db = getDb();
  const { data: sub, error } = await db.from("subscriptions").select("*").eq("id", id).single();
  if (error || !sub) notFound();

  const settings = await getSystemSettings();
  const createdAt = formatDateSync(sub.created_at, settings);
  const expiresAt = sub.expires_at ? formatDateSync(sub.expires_at, settings) : "---";
  const resetAt = sub.reset_at ? formatDateSync(sub.reset_at, settings) : "---";

  const statusBadge = (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
      sub.is_active
        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
    }`}>
      {sub.is_active ? "Đang hoạt động" : "Hết hạn/Khóa"}
    </span>
  );

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      <DetailBreadcrumb items={[
        { label: "Admin", href: "/admin" },
        { label: "Gói dịch vụ", href: "/admin/subscriptions" },
        { label: "Chi tiết" }
      ]} />

      <DetailHeader
        title={`Gói dịch vụ ${sub.id.slice(0, 8)}`}
        subtitle="Quản lý thông tin đăng ký và hạn mức AI"
        backHref="/admin/subscriptions"
        badge={statusBadge}
        actions={
          <div className="flex gap-2">
            <button className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm transition-colors">
              Gia hạn
            </button>
            <button className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm transition-colors">
              Cập nhật Plan
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <DetailSection title="Thông tin cơ bản" icon={<CreditCard className="size-5" />}>
          <DetailField label="Loại gói" value={<span className="font-bold uppercase">{sub.plan}</span>} />
          <DetailField label="Ngày tạo" value={createdAt} />
          <DetailField label="Ngày hết hạn" value={expiresAt} />
          <DetailField label="Trạng thái" value={sub.is_active ? "Kích hoạt" : "Vô hiệu hóa"} />
        </DetailSection>

        <DetailSection title="Hạn mức AI" icon={<Activity className="size-5" />}>
          <DetailField
            label="Đã sử dụng"
            value={`${sub.ai_requests_used} / ${sub.ai_requests_limit}`}
            helpText={`Reset vào: ${resetAt}`}
          />
          <DetailField label="Hạn mức" value={sub.ai_requests_limit} />
          <DetailField
            label="Tiến độ"
            value={
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mt-2">
                <div
                  className="bg-indigo-500 h-2 rounded-full"
                  style={{ width: `${Math.min(100, (sub.ai_requests_used / (sub.ai_requests_limit || 1)) * 100)}%` }}
                ></div>
              </div>
            }
          />
        </DetailSection>
      </div>

      <DetailSection title="Lịch sử Reset" icon={<Clock className="size-5" />}>
        <div className="p-6 text-sm text-slate-500 italic">
          {Array.isArray(sub.reset_history) && sub.reset_history.length > 0
            ? JSON.stringify(sub.reset_history)
            : "Chưa có lịch sử reset hạn mức."}
        </div>
      </DetailSection>
    </div>
  );
}
