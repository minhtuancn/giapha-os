import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import PageFrame from "@/components/PageFrame";
import ProposalList from "@/components/proposals/ProposalList";
import { askerIn, mayDecide, proposalsFor } from "@/lib/proposals/server";
import { getActiveFamilyId } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

export default async function ProposalsPage() {
  const who = await askerIn((await getUser())?.id, await getActiveFamilyId());
  if (!who) redirect("/dashboard");
  const [t, proposals] = await Promise.all([getTranslations("proposals"), proposalsFor(who)]);
  return (
    <PageFrame width="list" title={t("title")} description={t(mayDecide(who) ? "decideHint" : "mineHint")}>
      <ProposalList {...proposals} decides={mayDecide(who)} />
    </PageFrame>
  );
}
