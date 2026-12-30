import PageFrame from "@/components/PageFrame";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { UsersThree } from "@phosphor-icons/react/ssr";
import { getUser } from "@/utils/auth/queries";
import ToolCard from "@/components/tools/ToolCard";
import KinshipLookup from "@/components/kinship/KinshipLookup";

export const dynamic = "force-dynamic";

export default async function KinshipPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const t = await getTranslations("kinship");

  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>

      <ToolCard icon={<UsersThree weight="duotone" className="size-5" />}>
        <KinshipLookup />
      </ToolCard>
    </PageFrame>
  );
}
