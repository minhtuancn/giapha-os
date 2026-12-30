import { cookies } from "next/headers";
import { isReferralCode, REFERRAL_COOKIE, REFERRAL_DAYS } from "@/lib/referral";

/** A user's link for others: remembers who sent them, and shows what this is. */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const kept = await cookies();
  // The first who told somebody of it brought them.
  if (isReferralCode(code) && !kept.get(REFERRAL_COOKIE)) {
    kept.set(REFERRAL_COOKIE, code, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: REFERRAL_DAYS * 86_400, path: "/" });
  }
  return new Response(null, { status: 303, headers: { Location: "/" } });
}
