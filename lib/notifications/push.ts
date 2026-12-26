import { importPKCS8, SignJWT } from "jose";
import { getDb } from "@/lib/db";

// Firebase Cloud Messaging HTTP v1. The older server-key endpoint is shut down.
// FIREBASE_SERVICE_ACCOUNT holds the service account's JSON key.

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";
let cachedToken: { value: string; expiresAt: number } | undefined;

function getServiceAccount(): ServiceAccount | undefined {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as ServiceAccount;
  } catch {
    console.error("[push] FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    return undefined;
  }
}

async function getAccessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(account.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(await importPKCS8(account.private_key, "RS256"));
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new Error(`Firebase sign-in failed with status ${response.status}`);
  const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
  // Renew a minute early so a token never expires mid-run.
  cachedToken = { value: access_token, expiresAt: Date.now() + (expires_in - 60) * 1000 };
  return access_token;
}

export interface PushResult {
  sent: number;
  failed: number;
  configured: boolean;
}

export async function sendPushToUsers(
  userIds: string[],
  message: { title: string; body: string; data?: Record<string, string> },
): Promise<PushResult> {
  const account = getServiceAccount();
  if (!account) return { sent: 0, failed: 0, configured: false };
  const result: PushResult = { sent: 0, failed: 0, configured: true };
  if (userIds.length === 0) return result;

  const db = getDb();
  const { data: tokens } = await db
    .from("notification_tokens")
    .select("id, token")
    .in("user_id", userIds)
    .eq("is_active", true)
    .execute();
  if (!tokens?.length) return result;

  const accessToken = await getAccessToken(account);
  for (const { id, token } of tokens as { id: string; token: string }[]) {
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: { token, notification: { title: message.title, body: message.body }, data: message.data },
      }),
    });
    if (response.ok) {
      result.sent++;
      await db.from("notification_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", id).execute();
      continue;
    }
    result.failed++;
    // 404 UNREGISTERED: the app was removed or the token was replaced.
    if (response.status === 404) {
      await db.from("notification_tokens").update({ is_active: false }).eq("id", id).execute();
    } else {
      console.error(`[push] token ${id} failed with status ${response.status}`);
    }
  }
  return result;
}
