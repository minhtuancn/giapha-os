// app/admin/families/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { getIsAdmin } from "@/utils/supabase/queries";
import { getDb } from "@/lib/db";

async function guardAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Forbidden");
}

export async function forceDeleteFamily(id: string) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ status: "deleted", deleted_at: new Date().toISOString() })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}

export async function toggleFamilyTemplate(id: string, isTemplate: boolean) {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ is_template: isTemplate })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}

export async function setFamilyStatus(id: string, status: "active" | "suspended") {
  await guardAdmin();
  const db = getDb();
  await db
    .from("families")
    .update({ status })
    .eq("id", id)
    .execute();
  revalidatePath("/admin/families");
}
