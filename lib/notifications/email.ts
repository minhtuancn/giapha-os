import { getDb } from "@/lib/db";
import { keyHint, unseal } from "@/utils/encryption";
import { sendEmail } from "@/utils/email/resend";

export const RESEND_KEY = "resend_api_key";

/** The Resend key saved by the platform administrator, or the environment's. */
export async function getResendApiKey(): Promise<string | undefined> {
  const { data } = await getDb()
    .from("family_settings")
    .select("setting_value")
    .eq("setting_key", RESEND_KEY)
    .maybeSingle();
  return unseal(data?.setting_value) || process.env.RESEND_API_KEY || undefined;
}

/** The end of the key in use, for the settings page. */
export async function resendKeyHint(): Promise<string | null> {
  const key = await getResendApiKey();
  return key ? keyHint(key) : null;
}

export async function sendAppEmail(message: {
  to: string | string[];
  subject: string;
  html: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = await getResendApiKey();
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not configured" };
  return sendEmail(apiKey, {
    ...message,
    from: process.env.RESEND_FROM_EMAIL || "Gia Tộc Số <onboarding@resend.dev>",
  });
}
