import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import PageFrame from "@/components/PageFrame";
import PrintPage from "@/components/pay/PrintPage";
import { getDates } from "@/lib/display";
import { receiptOf } from "@/lib/payment/receipt";
import { getReceiverSetting } from "@/lib/payment/transfers";
import { receiptNumber } from "@/lib/payment/values";
import { getFamilyPermissions } from "@/utils/auth/family-access";
import { getIsSuperAdmin, getUser } from "@/utils/auth/queries";
import { money } from "@/utils/money";

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getUser()]);
  const receipt = user && (await receiptOf(id));
  if (!receipt) notFound();
  // Whoever paid, those who run the family it was paid for, and the operator.
  const allowed = receipt.payerId === user.id || (receipt.familyId !== null && (await getFamilyPermissions(receipt.familyId)).isAdmin) || (await getIsSuperAdmin());
  if (!allowed) notFound();
  const [t, dates, receiver] = await Promise.all([getTranslations("payments"), getDates(), getReceiverSetting()]);
  const facts: Array<[string, string]> = [
    [t("receiptNo"), receiptNumber(receipt.orderRef, receipt.paidAt)],
    [t("receiptDay"), dates.day(receipt.paidAt)],
    [t("payer"), receipt.payer],
    [t("family"), receipt.family],
    [t("for"), t(receipt.plan === "support" ? "forSupport" : "forPro")],
    [t("receiver"), receiver?.bankHolder ?? ""],
    [t("method"), t(`providers.${receipt.provider}`)],
  ];
  return (
    <PageFrame width="reading" title={t("receipt")} actions={<PrintPage label={t("print")} />}>
      <article className="card-base p-6 sm:p-8">
        <p className="font-serif text-2xl font-bold text-teal-800 dark:text-teal-200">{t("brand")}</p>
        <dl className="mt-6 grid gap-x-6 gap-y-3 text-base sm:grid-cols-[auto_1fr]">
          {facts.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-stone-600 dark:text-stone-300">{label}</dt>
              <dd className="font-semibold break-words text-stone-900 dark:text-stone-100">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 flex flex-wrap items-baseline justify-between gap-3 border-t border-stone-300 pt-4 dark:border-stone-600">
          <span className="text-lg text-stone-700 dark:text-stone-200">{t("amountPaid")}</span>
          <strong className="text-2xl text-stone-900 dark:text-stone-100">{money(receipt.amount, receipt.currency)}</strong>
        </p>
        <p className="mt-6 text-sm text-stone-600 dark:text-stone-300">{t("notTaxInvoice")}</p>
      </article>
    </PageFrame>
  );
}
