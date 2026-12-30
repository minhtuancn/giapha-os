import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import WhoAmI from "@/components/account/WhoAmI";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { askerIn, whoAmI } from "@/lib/proposals/server";
import { getActiveFamilyDb, getActiveFamilyId } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

/** The first page after an invitation: which family this is, and who the newcomer is in it. */
export default async function WelcomePage() {
  const who = await askerIn((await getUser())?.id, await getActiveFamilyId());
  if (!who) redirect("/dashboard");
  const db = await getActiveFamilyDb();
  const [t, { data: family }, self] = await Promise.all([
    getTranslations("welcome"),
    db.from("families").select("name, slug").eq("id", who.familyId).maybeSingle(),
    whoAmI(who),
  ]);
  if (!family) redirect("/dashboard");
  return (
    <PageFrame width="reading" title={t("title", { family: family.name })} description={t("description")}>
      <PageSection title={t("who")} description={t("whoHint")}>
        <WhoAmI {...self} />
      </PageSection>
      <div className="flex flex-wrap gap-3">
        <Link href={`/f/${family.slug}/tree`} className="btn-primary min-h-11">
          {t("tree")}
        </Link>
        <Link href="/dashboard" className="btn min-h-11">
          {t("home")}
        </Link>
      </div>
    </PageFrame>
  );
}
