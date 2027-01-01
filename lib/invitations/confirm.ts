import { getTranslations } from "next-intl/server";
import { sendAppEmail } from "@/lib/notifications/email";
import { escapeHtml } from "@/utils/email/resend";
import { getSiteUrl } from "@/utils/siteUrl";
import { confirmationOf, DAYS } from "./confirm-token";

/** Mails the link that proves the address. Whether it went. */
export async function askToConfirm(token: string, user: { id: string; email?: string | null }, familyName: string): Promise<boolean> {
  if (!user.email) return false;
  const link = `${getSiteUrl()}/api/v1/auth/confirm-invitation?c=${encodeURIComponent(confirmationOf(token, user.id, user.email))}`;
  const t = await getTranslations("invitations");
  const family = escapeHtml(familyName);
  const { ok, error } = await sendAppEmail({
    to: user.email,
    subject: t("mailConfirmSubject", { family: familyName }),
    html: `
<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917;">
  <h2 style="color:#78350f;">${escapeHtml(t("mailConfirmTitle"))}</h2>
  <p>${t.markup("mailConfirmBody", { family, b: (chunks) => `<strong>${chunks}</strong>` })}</p>
  <p><a href="${link}" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;">${escapeHtml(t("mailConfirmButton"))}</a></p>
  <p style="color:#78716c;font-size:13px;">${escapeHtml(t("mailConfirmFooter", { days: DAYS }))}</p>
</div>`,
  });
  if (!ok) console.warn("[invitations] confirmation not sent:", error);
  return ok;
}
