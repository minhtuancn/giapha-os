import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import {Robot} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import BotSettings from "@/components/BotSettings";
import BotAISettings from "@/components/BotAISettings";
import { getTranslations } from "next-intl/server";

export default async function BotSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("branches");
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");

  const { id } = await params;
  const db = getDb();

  const { data: branch } = await db
    .from("branches")
    .select("id, name, description")
    .eq("id", id)
    .single();

  if (!branch) redirect("/dashboard/settings/branches");

  const { data: botConfig } = await db
    .from("branch_bots")
    .select("*")
    .eq("branch_id", id)
    .eq("platform", "telegram")
    .maybeSingle();

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <Robot weight="duotone" className="size-6 text-amber-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">
            {t("botTitle", { name: branch.name })}
          </h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {t("telegramBotDescription")}
          </p>
        </div>
      </div>

      <BotSettings branchId={id} branchName={branch.name} initialBot={botConfig} />

      <BotAISettings branchId={id} branchName={branch.name} initialBot={botConfig} />
    </div>
  );
}
