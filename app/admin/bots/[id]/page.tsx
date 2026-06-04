import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { formatDate } from "@/utils/format";
import { Bot, MessageSquare, Shield, Info, Calendar, GitBranch, Settings, Key } from "lucide-react";
import Link from "next/link";

export default async function BotDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await getProfile();
  if (!profile || profile.role !== "admin") {
    redirect("/dashboard");
  }

  const { id } = await params;
  const db = getDb();

  const { data: bot, error } = await db
    .from("branch_bots")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !bot) {
    notFound();
  }

  // Get branch name
  let branchName = null;
  if (bot.branch_id) {
    const { data: branch } = await db
      .from("branches")
      .select("name")
      .eq("id", bot.branch_id)
      .maybeSingle();
    if (branch) branchName = branch.name;
  }

  const breadcrumbItems = [
    { label: "Quản trị", href: "/admin/analytics" },
    { label: "Cấu hình Bot", href: "/admin/bots" },
    { label: bot.bot_username || bot.platform }
  ];

  const formattedCreatedAt = await formatDate(bot.created_at);
  const formattedUpdatedAt = await formatDate(bot.updated_at);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={bot.bot_username ? `@${bot.bot_username}` : "Cấu hình Bot"}
        subtitle={`Nền tảng: ${bot.platform.toUpperCase()}`}
        canEdit={true}
        editHref={`/dashboard/settings/branches/${bot.branch_id}/bot`}
        backHref="/admin/bots"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              bot.is_active
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            {bot.is_active ? "Đang hoạt động" : "Ngừng hoạt động"}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title="Thông tin chung"
          icon={<Bot className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Nền tảng"
              value={bot.platform.toUpperCase()}
              icon={<MessageSquare className="w-4 h-4" />}
            />
            <DetailField
              label="Tên người dùng Bot"
              value={bot.bot_username ? `@${bot.bot_username}` : null}
            />
            <DetailField
              label="Chi / Nhánh phụ trách"
              value={
                bot.branch_id ? (
                  <Link
                    href={`/dashboard/branches/${bot.branch_id}`}
                    className="text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <GitBranch className="w-4 h-4" />
                    {branchName || "Xem chi nhánh"}
                  </Link>
                ) : (
                  <span className="text-stone-400 italic">Dùng chung hệ thống</span>
                )
              }
            />
            <DetailField
              label="Chat ID"
              value={bot.chat_id ? <code className="text-xs">{bot.chat_id}</code> : null}
            />
            <DetailField
              label="Webhook"
              value={bot.webhook_registered ? "Đã đăng ký" : "Chưa đăng ký"}
              icon={<Settings className="w-4 h-4" />}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Cấu hình AI"
          icon={<Shield className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Kích hoạt AI"
              value={bot.ai_enabled ? "Bật" : "Tắt"}
            />
            <DetailField
              label="Nhà cung cấp AI"
              value={bot.ai_provider}
            />
            <DetailField
              label="Model AI"
              value={bot.ai_model}
            />
            <DetailField
              label="API Base URL"
              value={bot.ai_base_url || "Mặc định"}
            />
            <DetailField
              label="System Prompt"
              value={bot.ai_system_prompt}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Bảo mật & Token"
          icon={<Key className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1">
            <DetailField
              label="Bot Token"
              value={
                bot.bot_token ? (
                  <code className="text-xs bg-stone-100 px-1.5 py-1 rounded break-all">
                    {bot.bot_token.substring(0, 10)}... (Đã ẩn)
                  </code>
                ) : (
                  <span className="text-stone-400 italic">Chưa đặt</span>
                )
              }
              colSpan={2}
            />
            <DetailField
              label="AI API Key"
              value={
                bot.ai_api_key ? (
                  <code className="text-xs bg-stone-100 px-1.5 py-1 rounded break-all">
                    {bot.ai_api_key.substring(0, 10)}... (Đã ẩn)
                  </code>
                ) : (
                  <span className="text-stone-400 italic">Sử dụng key hệ thống</span>
                )
              }
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title="Thông tin hệ thống"
          icon={<Calendar className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label="Ngày tạo"
              value={formattedCreatedAt}
            />
            <DetailField
              label="Cập nhật lần cuối"
              value={formattedUpdatedAt}
            />
            <DetailField
              label="ID Bản ghi"
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">{bot.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}