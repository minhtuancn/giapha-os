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
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="title">{t("reviewTitle")}</h1>
        <p className="mt-1 max-w-prose text-base text-stone-600 dark:text-stone-300">{t("reviewHint")}</p>
      </header>
      <ReviewList {...proposals} />
    </main>
  );
}
