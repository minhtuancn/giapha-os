"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { actionError } from "@/utils/actionError";
import { getFamilyPermissions } from "@/utils/auth/family-access";

export interface FamilyInfo {
  name: string;
  description: string;
  kinship_region: string;
  gio_to_name: string;
  gio_to_lunar_day: number;
  gio_to_lunar_month: number;
}

const between = (value: number, max: number) => Number.isInteger(value) && value >= 1 && value <= max;

/** What a family calls itself and when it honours its first ancestor. Its address (slug) stays, links keep working. */
export async function updateFamilyInfo(id: string, info: FamilyInfo): Promise<{ error?: string }> {
  if (!(await getFamilyPermissions(id)).isAdmin) return { error: await actionError("noPermission") };
  const name = String(info.name).trim();
  if (name.length < 3) return { error: await actionError("familyNameTooShort") };
  if (name.length > 120) return { error: await actionError("familyNameTooLong") };
  if (!between(info.gio_to_lunar_day, 30) || !between(info.gio_to_lunar_month, 12) || !["bac", "trung", "nam"].includes(info.kinship_region)) {
    return { error: await actionError("saveFailed") };
  }
  const { error } = await getDb([id])
    .from("families")
    .update({
      name,
      description: String(info.description).trim().slice(0, 1000) || null,
      kinship_region: info.kinship_region,
      gio_to_lunar_day: info.gio_to_lunar_day,
      gio_to_lunar_month: info.gio_to_lunar_month,
      // An empty name keeps the one before: the column has no empty value.
      ...(String(info.gio_to_name).trim() && { gio_to_name: String(info.gio_to_name).trim().slice(0, 120) }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .execute();
  if (error) {
    console.error("[families] update failed", error);
    return { error: await actionError("saveFailed") };
  }
  revalidatePath("/", "layout");
  return {};
}
