import { cache } from "react";
import { cookies, headers } from "next/headers";
import { resolveRequestUser } from "@/lib/auth/request-user";
import { getDb } from "@/lib/db";

// Identity comes from the signed token only. Never read it from x-user-*
// request headers: a client can send those itself on any route.
const getTokenUser = cache(async () => {
  const [headersList, cookieStore] = await Promise.all([headers(), cookies()]);
  return resolveRequestUser(
    headersList.get("authorization"),
    cookieStore.get("access_token")?.value,
  );
});

export async function getUser() {
  const user = await getTokenUser();
  return user ? { id: user.id, email: user.email } : null;
}

export async function getProfile(userId?: string) {
  const targetId = userId || (await getUser())?.id;
  if (!targetId) return null;
  const { data } = await getDb().from("profiles").select("*").eq("id", targetId).single();
  return data;
}

/** Platform-level admin (whole deployment), not the admin of one family. */
export async function getIsAdmin() {
  const profile = await getProfile();
  return profile?.role === "admin" || profile?.role === "super_admin";
}

/** The operator of the deployment, who may set what the server itself connects to. */
export async function getIsSuperAdmin() {
  return (await getProfile())?.role === "super_admin";
}
