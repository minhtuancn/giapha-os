import PageFrame from "@/components/PageFrame";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import ReviewList from "@/components/sites/ReviewList";
import { decidersOf, getProposals } from "@/lib/sites/server";
import { getUser } from "@/utils/auth/queries";

export default async function CemeteryReviewPage() {
  const who = await decidersOf((await getUser())?.id);
  if (!who) redirect("/login");
  const [t, proposals] = await Promise.all([getTranslations("sites"), getProposals(who)]);
  return (
    <PageFrame width="list" title={t("reviewTitle")} description={t("reviewHint")}>
      <ReviewList {...proposals} />
    </PageFrame>
  );
}
