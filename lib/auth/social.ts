/**
 * Social Login Configuration
 *
 * To enable a provider, set the corresponding env vars and flip `enabled` to true.
 * Providers: google, facebook
 *
 * Google OAuth2:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL
 *   https://console.cloud.google.com/apis/credentials
 *
 * Facebook OAuth2:
 *   FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, FACEBOOK_CALLBACK_URL
 *   https://developers.facebook.com/apps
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

function getGoogleConfig(): SocialProviderConfig {
  return {
    id: "google",
    name: "Google",
    enabled: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
    scopes: ["openid", "email", "profile"],
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || "/api/v1/auth/social/callback/google",
  };
}

function getFacebookConfig(): SocialProviderConfig {
  return {
    id: "facebook",
    name: "Facebook",
    enabled: !!process.env.FACEBOOK_APP_ID && !!process.env.FACEBOOK_APP_SECRET,
    clientId: process.env.FACEBOOK_APP_ID || "",
    clientSecret: process.env.FACEBOOK_APP_SECRET || "",
    authorizationUrl: "https://www.facebook.com/v18.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v18.0/oauth/access_token",
    userInfoUrl: "https://graph.facebook.com/v18.0/me?fields=id,name,email,picture",
    scopes: ["email", "public_profile"],
    callbackUrl: process.env.FACEBOOK_CALLBACK_URL || "/api/v1/auth/social/callback/facebook",
  };
}

export function getSocialProviders(): SocialProviderConfig[] {
  return [getGoogleConfig(), getFacebookConfig()];
}

export function getSocialProvider(id: string): SocialProviderConfig | undefined {
  return getSocialProviders().find((p) => p.id === id);
}
