import PageFrame from "@/components/PageFrame";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { redirect } from "next/navigation";
import BotSettings from "@/components/BotSettings";
import { viewBot } from "@/lib/bot/settings";
import { getDb } from "@/lib/db";
import { getTranslations } from "next-intl/server";

export default async function BotSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations("branches");
  const { id } = await params;
  const db = await getScopedDb();

  const { data: branch } = await db
    .from("branches")
    .select("id, name, description, family_id")
    .eq("id", id)
    .single();

  if (!branch) redirect("/dashboard/settings/branches");
  const { isAdmin } = await getFamilyPermissions(branch.family_id);
  if (!isAdmin) redirect("/dashboard");

  const bot = await viewBot(getDb(branch.family_id as string), id);

  return (
    <PageFrame width="reading" title={t("botTitle", { name: branch.name })} description={t("telegramBotDescription")}>

      <BotSettings branchId={id} initial={bot} />
    </PageFrame>
  );
}
