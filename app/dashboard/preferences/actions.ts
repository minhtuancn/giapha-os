"use server";

import { getDb } from "@/lib/db";
import { getUser } from "@/utils/supabase/queries";

export async function getUserPreferences() {
  const user = await getUser();
  if (!user) return null;

  const db = getDb();
  const { data } = await db
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .single();
  return data;
}

export async function saveUserPreferences(prefs: {
  default_root_person_id?: string | null;
  default_branch_id?: string | null;
  default_generation_from?: number | null;
}) {
  const user = await getUser();
  if (!user) throw new Error("Chưa đăng nhập");

  const db = getDb();
  const { error } = await db
    .from("user_preferences")
    .upsert({ user_id: user.id, ...prefs })
    .execute();

  if (error) throw new Error(error);
}
