import { ClipboardText } from "@phosphor-icons/react/ssr";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import WhoAmI from "@/components/account/WhoAmI";
import { PageSection } from "@/components/PageFrame";
import { askerIn, countWaiting, whoAmI } from "@/lib/proposals/server";

/** What the dashboard asks of its reader: who they are in the family, and proposals to decide on. Nothing when all is settled. */
export default async function AccountNotes({ userId, familyId }: { userId: string; familyId: string }) {
  const who = await askerIn(userId, familyId);
  if (!who) return null;
  const [t, tWelcome, self, waiting] = await Promise.all([getTranslations("proposals"), getTranslations("welcome"), whoAmI(who), countWaiting(who)]);
  return (
    <>
      {waiting > 0 && (
        <Link href="/dashboard/proposals" className="flex min-h-14 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-base font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-100 dark:hover:bg-amber-900/50">
          <ClipboardText weight="duotone" className="size-6 shrink-0" aria-hidden="true" />
          {t("waitingNote", { count: waiting })}
        </Link>
      )}
      {!self.person && !self.waiting && self.people.length > 0 && (
        <PageSection title={tWelcome("who")} description={tWelcome("whoHint")}>
          <WhoAmI {...self} />
        </PageSection>
      )}
    </>
  );
}
