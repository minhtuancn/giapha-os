import { getTranslations } from "next-intl/server";
import { dayInVietnam } from "@/lib/events/day";
import { paymentOverview } from "@/lib/payment/overview";
import { csvLine } from "@/lib/payment/values";
import { getIsSuperAdmin } from "@/utils/auth/queries";

/** All orders as a table for the books of the operator. */
export async function GET() {
  if (!(await getIsSuperAdmin())) return Response.json({ error: "Forbidden" }, { status: 403 });
  const [t, { rows }] = await Promise.all([getTranslations("payments"), paymentOverview()]);
  const head = [t("orderDay"), t("paidDay"), t("transferWords"), t("payer"), t("family"), t("for"), t("method"), t("amount"), t("currency"), t("state")];
  const lines = rows.map((row) => [
    dayInVietnam(row.at),
    row.paidAt ? dayInVietnam(row.paidAt) : "",
    row.words,
    row.payer,
    row.family,
    t(row.plan === "support" ? "forSupport" : "forPro"),
    t(`providers.${row.provider}`),
    row.currency === "CNY" ? row.amount / 100 : row.amount,
    row.currency,
    t(`states.${row.status === "paid" || row.status === "failed" ? row.status : "pending"}`),
  ]);
  // The mark at the beginning tells spreadsheets that the letters are UTF-8.
  return new Response(`\ufeff${[head, ...lines].map(csvLine).join("\r\n")}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="thanh-toan-${dayInVietnam(Date.now())}.csv"`, "Cache-Control": "no-store" },
  });
}
