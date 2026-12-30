import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import PageFrame, { PageSection } from "@/components/PageFrame";
import Orders from "@/components/pay/Orders";
import SupportForm from "@/components/pay/SupportForm";
import TransferCode from "@/components/pay/TransferCode";
import { getDates } from "@/lib/display";
import { getReceiver, supporters, supportOf } from "@/lib/payment/transfers";
import { getProfile, getUser } from "@/utils/auth/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payments");
  return { title: t("supportTitle"), description: t("supportHint") };
}

/** Whoever finds the project useful can give something; nothing is unlocked by it. */
export default async function SupportPage() {
  const [t, user, profile, receiver, people, dates] = await Promise.all([getTranslations("payments"), getUser(), getProfile(), getReceiver(), supporters(), getDates()]);
  const own = user ? await supportOf(user.id) : [];
  return (
    <PageFrame width="reading" title={t("supportTitle")} description={t("supportHint")}>
      {!receiver ? (
        <p className="text-base text-stone-700 dark:text-stone-200">{t("closed")}</p>
      ) : user ? (
        <PageSection title={t("give")} description={t("giveHint")}>
          <SupportForm receiver={receiver} ownName={profile?.full_name ?? ""} />
        </PageSection>
      ) : (
        <PageSection title={t("give")} description={t("giveHint")}>
          <TransferCode bin={receiver.bankBin} account={receiver.bankAccount} holder={receiver.bankHolder} note={t("guestNote")} hint={t("scanHint")} alt={t("codeAlt")} />
          <p className="mt-3 text-base text-stone-600 dark:text-stone-300">
            {t.rich("signInToBeNamed", { link: (chunks) => <Link href="/login" className="font-semibold text-teal-700 underline dark:text-teal-300">{chunks}</Link> })}
          </p>
        </PageSection>
      )}
      {own.length > 0 && (
        <PageSection title={t("yourSupport")}>
          <Orders orders={own} />
        </PageSection>
      )}
      {people.length > 0 && (
        <PageSection title={t("supporters")}>
          <ul className="divide-y divide-stone-200 dark:divide-stone-700">
            {people.map(({ name, note, on }, index) => (
              <li key={index} className="py-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold text-stone-900 dark:text-stone-100">{name}</span>
                  <span className="text-sm text-stone-600 dark:text-stone-300">{dates.day(on)}</span>
                </p>
                {note && <p className="text-base break-words text-stone-700 dark:text-stone-200">{note}</p>}
              </li>
            ))}
          </ul>
        </PageSection>
      )}
    </PageFrame>
  );
}
