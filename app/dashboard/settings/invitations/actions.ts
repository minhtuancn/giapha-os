"use server";

import { randomBytes } from "crypto";
import { getDb } from "@/lib/db";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { revalidatePath } from "next/cache";

export async function createInvitation(data: {
  branch_id: string | null;
  role: "member" | "editor";
  email: string;
  max_uses: number;
  expires_days: number | null;
}) {
  const { isAdmin } = await getFamilyPermissions();
  const familyId = await getActiveFamilyId();
  if (!isAdmin || !familyId) throw new Error("Unauthorized");

  const user = await getUser();
  const db = await getActiveFamilyDb();

  const expires_at = data.expires_days
    ? new Date(Date.now() + data.expires_days * 86400 * 1000).toISOString()
    : null;

  const { data: created, error } = await db
    .from("invitations")
    .insert({
      token: randomBytes(32).toString("hex"),
      family_id: familyId,
      branch_id: data.branch_id,
      invited_by: user?.id,
      role: data.role === "editor" ? "editor" : "member",
      email: data.email || null,
      max_uses: data.max_uses,
      expires_at,
    })
    .select("token")
    .single();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings/invitations");
  return created?.token;
}

export async function deleteInvitation(id: string) {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) throw new Error("Unauthorized");

  const db = await getActiveFamilyDb();
  const { error } = await db.from("invitations").delete().eq("id", id).execute();
  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings/invitations");
}

export async function redeemInvitationToken(
  token: string,
  userData: { full_name: string; phone_number: string },
) {
  const db = getDb();
  const user = await getUser();
  if (!user) throw new Error("Chưa đăng nhập");

  const { data: inv } = await db
    .from("invitations")
    .select("*, branch:branches(family_id)")
    .eq("token", token)
    .maybeSingle();

  if (!inv) throw new Error("Mã mời không hợp lệ");
  if (inv.expires_at && new Date(inv.expires_at) < new Date())
    throw new Error("Mã mời đã hết hạn");
  if (inv.email && inv.email.toLowerCase() !== user.email?.toLowerCase())
    throw new Error("Mã mời này dành cho một địa chỉ email khác");

  // Invitations created before family_id existed belong to their branch's family.
  const familyId: string | null = inv.family_id ?? inv.branch?.family_id ?? null;
  if (!familyId) throw new Error("Mã mời không gắn với dòng họ nào. Hãy xin mã mới.");

  const { data: membership } = await db
    .from("family_members")
    .select("id")
    .eq("family_id", familyId)
    .eq("user_id", user.id)
    .maybeSingle();

  await db.transaction(async (tx) => {
    if (!membership) {
      // Conditional update: a concurrent request may have used the last slot.
      const used = await tx
        .from("invitations")
        .update({ uses_count: inv.uses_count + 1 })
        .in("id", [inv.id])
        .eq("uses_count", inv.uses_count)
        .lt("uses_count", inv.max_uses)
        .execute();
      if (used.error) throw new Error(used.error);
      if (used.count !== 1) throw new Error("Mã mời đã hết lượt sử dụng");

      const joined = await tx
        .from("family_members")
        .insert({ family_id: familyId, user_id: user.id, role: inv.role })
        .execute();
      if (joined.error) throw new Error(joined.error);
    }

    const { error } = await tx
      .from("profiles")
      .update({
        account_status: "active",
        is_active: true,
        ...(userData.full_name.trim() ? { full_name: userData.full_name.trim() } : {}),
        phone_number: userData.phone_number || null,
        onboarding_completed: true,
        invited_via_token: token,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .execute();
    if (error) throw new Error(error);
  });

  revalidatePath("/dashboard");
  return { family_id: familyId, branch_id: inv.branch_id };
}
