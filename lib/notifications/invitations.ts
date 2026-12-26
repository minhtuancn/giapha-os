import { getDb } from "@/lib/db";
import { escapeHtml } from "@/utils/email/resend";
import { getSiteUrl } from "@/utils/siteUrl";
import { sendAppEmail } from "./email";

/** Keeps one account from using the server to mail strangers in bulk. */
const MAX_EMAILS_PER_DAY = 50;

/**
 * Emails the join links. Returns how many were sent: the links also work when
 * copied by hand, so a missing or failing mail service is not an error.
 */
export async function emailInvitations(
  invitations: { email: string; token: string }[],
  family: { name: string },
  invitedBy: string,
): Promise<number> {
  if (invitations.length === 0) return 0;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await getDb()
    .from("invitations")
    .select("id", { count: "exact", head: true })
    .eq("invited_by", invitedBy)
    .not("email", "is", null)
    .gte("created_at", since)
    .execute();
  // The new invitations are already stored, so they are part of the count.
  if (error || (count ?? 0) > MAX_EMAILS_PER_DAY) return 0;

  const name = escapeHtml(family.name);
  const results = await Promise.all(
    invitations.map(({ email, token }) => {
      const link = `${getSiteUrl()}/join/${token}`;
      return sendAppEmail({
        to: email,
        subject: `Lời mời tham gia gia phả ${family.name}`,
        html: `
<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1c1917;">
  <h2 style="color:#78350f;">Mời bạn tham gia ${name}</h2>
  <p>Người quản lý gia phả <strong>${name}</strong> mời bạn cùng xem và đóng góp trên Gia Tộc Số.</p>
  <p><a href="${link}" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;">Nhận lời mời</a></p>
  <p style="color:#78716c;font-size:13px;">Nếu nút không bấm được, hãy mở liên kết: ${link}<br/>Nếu bạn không quen người mời, hãy bỏ qua email này.</p>
</div>`,
      });
    }),
  );
  for (const { ok, error: reason } of results) {
    if (!ok) console.warn("[invitations] email not sent:", reason);
  }
  return results.filter(({ ok }) => ok).length;
}
