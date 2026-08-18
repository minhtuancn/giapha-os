import { headers } from "next/headers";
import { getDb } from "@/lib/db";

export async function getUser() {
  const headersList = await headers();
  const id = headersList.get("x-user-id");
  const email = headersList.get("x-user-email");
  if (!id) return null;
  return { id, email: email || "" };
}

export async function getProfile(userId?: string) {
  const user = await getUser();
  const targetId = userId || user?.id;
  if (!targetId) return null;
  const db = getDb();
  const { data } = await db.from("profiles").select("*").eq("id", targetId).single();
  return data;
}

export async function getIsAdmin() {
  const headersList = await headers();
  const role = headersList.get("x-user-role");
  if (role) return role === "admin" || role === "super_admin";

  const profile = await getProfile();
  return profile?.role === "admin" || profile?.role === "super_admin";
}
