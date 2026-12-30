import { getDates } from "@/lib/display";
import { getDb } from "@/lib/db";
import { getIsAdmin } from "@/utils/auth/queries";
import { redirect, notFound } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  DetailField,
  DetailBreadcrumb
} from "@/components/detail";
import { keyHint, unseal } from "@/utils/encryption";
import {Robot, Chat, Shield, CalendarDots, GitBranch, Gear, Key} from "@phosphor-icons/react/ssr"
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function BotDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("admin");
  if (!(await getIsAdmin())) {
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
    { label: t("botDetail.breadcrumb.admin"), href: "/admin/analytics" },
    { label: t("botDetail.breadcrumb.bots"), href: "/admin/bots" },
    { label: bot.bot_username || bot.platform }
  ];

  const show = await getDates();
  const formattedCreatedAt = show.day(bot.created_at);
  const formattedUpdatedAt = show.day(bot.updated_at);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <DetailBreadcrumb items={breadcrumbItems} />

      <DetailHeader
        title={bot.bot_username ? `@${bot.bot_username}` : t("botDetail.title")}
        subtitle={t("botDetail.platform", { platform: bot.platform.toUpperCase() })}
        canEdit={true}
        editHref={`/dashboard/settings/branches/${bot.branch_id}/bot`}
        backHref="/admin/bots"
        badge={
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              bot.is_active
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
            }`}
          >
            {bot.is_active ? t("botDetail.active") : t("botDetail.inactive")}
          </span>
        }
      />

      <div className="space-y-6">
        <DetailSection
          title={t("botDetail.sections.general")}
          icon={<Robot weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("botDetail.fields.platform")}
              value={bot.platform.toUpperCase()}
              icon={<Chat weight="duotone" className="w-4 h-4" />}
            />
            <DetailField
              label={t("botDetail.fields.username")}
              value={bot.bot_username ? `@${bot.bot_username}` : null}
            />
            <DetailField
              label={t("botDetail.fields.branch")}
              value={
                bot.branch_id ? (
                  <Link
                    href={`/dashboard/branches/${bot.branch_id}`}
                    className="text-teal-600 hover:underline flex items-center gap-1 dark:text-teal-400"
                  >
                    <GitBranch weight="duotone" className="w-4 h-4" />
                    {branchName || t("botDetail.viewBranch")}
                  </Link>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("botDetail.systemWide")}</span>
                )
              }
            />
            <DetailField
              label={t("botDetail.fields.chatId")}
              value={bot.chat_id ? <code className="text-xs">{bot.chat_id}</code> : null}
            />
            <DetailField
              label={t("botDetail.fields.webhook")}
              value={bot.webhook_registered ? t("botDetail.registered") : t("botDetail.notRegistered")}
              icon={<Gear weight="duotone" className="w-4 h-4" />}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("botDetail.sections.ai")}
          icon={<Shield weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("botDetail.fields.aiEnabled")}
              value={bot.ai_enabled ? t("botDetail.enabled") : t("botDetail.disabled")}
            />
            <DetailField
              label={t("botDetail.fields.systemPrompt")}
              value={bot.ai_system_prompt}
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("botDetail.sections.security")}
          icon={<Key weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1">
            <DetailField
              label={t("botDetail.fields.botToken")}
              value={
                bot.bot_token ? (
                  <code className="text-xs bg-stone-100 px-1.5 py-1 rounded break-all dark:bg-stone-700">
                    {t("botDetail.maskedToken", { token: keyHint(unseal(bot.bot_token)) })}
                  </code>
                ) : (
                  <span className="text-stone-500 dark:text-stone-400 italic">{t("botDetail.notSet")}</span>
                )
              }
              colSpan={2}
            />
          </div>
        </DetailSection>

        <DetailSection
          title={t("botDetail.sections.system")}
          icon={<CalendarDots weight="duotone" className="w-5 h-5" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2">
            <DetailField
              label={t("botDetail.fields.createdAt")}
              value={formattedCreatedAt}
            />
            <DetailField
              label={t("botDetail.fields.updatedAt")}
              value={formattedUpdatedAt}
            />
            <DetailField
              label={t("botDetail.fields.recordId")}
              value={<code className="text-xs bg-stone-100 px-1 py-0.5 rounded dark:bg-stone-700">{bot.id}</code>}
              colSpan={2}
            />
          </div>
        </DetailSection>
      </div>
    </div>
  );
}
