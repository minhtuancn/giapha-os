/**
 * Social Login Configuration
 * Reads from SystemSettings DB first, falls back to env vars for dev.
 */

export interface SocialProviderConfig {
  id: "google" | "facebook";
  name: string;
  enabled: boolean;
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  scopes: string[];
  callbackUrl: string;
}

import { getSocialSettingsFromDb, decryptValue } from "./social-encryption";

const PROVIDER_META: Record<string, { name: string; authorizationUrl: string; tokenUrl: string; userInfoUrl: string; scopes: string[] }> = {
  google: {
    name: "Google",
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
    scopes: ["openid", "email", "profile"],
  },
  facebook: {
    name: "Facebook",
    authorizationUrl: "https://www.facebook.com/v18.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v18.0/oauth/access_token",
    userInfoUrl: "https://graph.facebook.com/v18.0/me?fields=id,name,email,picture",
    scopes: ["email", "public_profile"],
  },
};

const ENV_KEYS: Record<string, { id: string; secret: string; callback: string }> = {
  google: { id: "GOOGLE_CLIENT_ID", secret: "GOOGLE_CLIENT_SECRET", callback: "GOOGLE_CALLBACK_URL" },
  facebook: { id: "FACEBOOK_APP_ID", secret: "FACEBOOK_APP_SECRET", callback: "FACEBOOK_CALLBACK_URL" },
};

export async function getSocialConfig(id: string): Promise<SocialProviderConfig | undefined> {
  const meta = PROVIDER_META[id];
  if (!meta) return undefined;

  const dbConfig = await getSocialSettingsFromDb();
  const providerSetting = dbConfig?.providers?.[id];

  if (providerSetting?.client_id && providerSetting?.client_secret) {
    return {
      id: id as "google" | "facebook",
      name: meta.name,
      enabled: providerSetting.enabled,
      clientId: await decryptValue(providerSetting.client_id),
      clientSecret: await decryptValue(providerSetting.client_secret),
      authorizationUrl: meta.authorizationUrl,
      tokenUrl: meta.tokenUrl,
      userInfoUrl: meta.userInfoUrl,
      scopes: meta.scopes,
      callbackUrl: providerSetting.callback_url,
    };
  }

  // Fallback to env vars
  const env = ENV_KEYS[id];
  return {
    id: id as "google" | "facebook",
    name: meta.name,
    enabled: !!process.env[env.id] && !!process.env[env.secret],
    clientId: process.env[env.id] || "",
    clientSecret: process.env[env.secret] || "",
    authorizationUrl: meta.authorizationUrl,
    tokenUrl: meta.tokenUrl,
    userInfoUrl: meta.userInfoUrl,
    scopes: meta.scopes,
    callbackUrl: process.env[env.callback] || `/api/v1/auth/social/callback/${id}`,
  };
}

export async function getSocialProviders(): Promise<SocialProviderConfig[]> {
  const ids = Object.keys(PROVIDER_META);
  const results = await Promise.all(ids.map((id) => getSocialConfig(id)));
  return results.filter((r): r is SocialProviderConfig => r !== undefined);
}

export async function isSocialAvailable(id: string): Promise<boolean> {
  const config = await getSocialConfig(id);
  return config?.enabled ?? false;
}
