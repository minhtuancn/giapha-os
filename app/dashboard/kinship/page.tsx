import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { UsersThree } from "@phosphor-icons/react/ssr";
import { getUser } from "@/utils/auth/queries";
import ToolPageHeader from "@/components/tools/ToolPageHeader";
import ToolCard from "@/components/tools/ToolCard";
import KinshipLookup from "@/components/kinship/KinshipLookup";

export const dynamic = "force-dynamic";

export default async function KinshipPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const t = await getTranslations("kinship");

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <ToolPageHeader title={t("title")} subtitle={t("description")} />

      <ToolCard icon={<UsersThree weight="duotone" className="size-5" />}>
        <KinshipLookup />
      </ToolCard>
    </div>
  );
}
