import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { acceptInvitation } from "@/lib/invitations/accept";
import { readConfirmation } from "@/lib/invitations/confirm-token";
import { logger } from "@/lib/logger";
import { requestOrigin } from "@/utils/siteUrl";

/**
 * The link mailed to an invited address. Opening it shows the address is the
 * account holder's, so the invitation for it holds; then they sign in.
 */
export async function GET(request: NextRequest) {
  const claim = readConfirmation(request.nextUrl.searchParams.get("c"));
  const to = (path: string) => NextResponse.redirect(new URL(path, requestOrigin(request)), 303);
  if (!claim) return to("/login?error=invite_confirm_failed");
  try {
    const { data: user } = await getDb().from("auth_users").select("id, email").eq("id", claim.userId).maybeSingle();
    // The account's address may have changed since the mail went out.
    if (!user || String(user.email).toLowerCase() !== claim.email) return to("/login?error=invite_confirm_failed");
    await acceptInvitation(claim.token, { id: claim.userId, email: claim.email }, {}, { emailProven: true });
    return to("/login?error=invite_confirmed");
  } catch (error) {
    logger.warn("Invitation not accepted from the confirmation link", { error: String(error) });
    return to("/login?error=invite_confirm_failed");
  }
}
