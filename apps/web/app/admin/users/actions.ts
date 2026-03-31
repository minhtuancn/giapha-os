// app/admin/users/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function approveUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ account_status: "active", is_active: true })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function setUserRole(id: string, role: "admin" | "editor" | "member") {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ role })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function blockUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ is_active: false })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}

export async function unblockUser(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("profiles")
    .update({ is_active: true, account_status: "active" })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/users");
}
