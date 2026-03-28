import { Profile } from "@/types";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cookies } from "next/headers";
import { cache } from "react";

// Keep getSupabase for backward compatibility — some files may still need it
// Will be removed once all direct Supabase calls are migrated
export const getSupabase = cache(async () => {
  const { createClient } = await import("@/utils/supabase/server");
  const cookieStore = await cookies();
  return createClient(cookieStore);
});

export const getUser = cache(async () => {
  const provider = process.env.AUTH_PROVIDER || "supabase";

  if (provider === "supabase") {
    // Supabase mode: use cookie-based session
    const supabase = await getSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) return user;

    // Fallback: check access_token cookie (set by apiClient login)
    const cookieStore = await cookies();
    const token = cookieStore.get("access_token")?.value;
    if (token) {
      const { data: { user: tokenUser } } = await supabase.auth.getUser(token);
      return tokenUser;
    }
    return null;
  }

  // Local auth mode: read token from cookie
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  if (!token) return null;

  const auth = getAuth();
  const { user } = await auth.getUser(token);
  return user;
});

export const getProfile = cache(async (userId?: string) => {
  let id = userId;
  if (!id) {
    const user = await getUser();
    if (!user) return null;
    id = user.id;
  }

  const db = getDb();
  const { data: profile } = await db
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  return profile as Profile | null;
});

export const getIsAdmin = cache(async () => {
  const profile = await getProfile();
  return profile?.role === "admin";
});
