"use server";

import { actionError } from "@/utils/actionError";
import { randomBytes } from "crypto";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { acceptInvitation } from "@/lib/invitations/accept";
import { emailInvitations } from "@/lib/notifications/invitations";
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
    .select("id, token")
    .single();

  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings/invitations");
  if (!created) return null;

  let emailed = false;
  if (data.email && user) {
    const { data: family } = await db.from("families").select("name").eq("id", familyId).maybeSingle();
    emailed = (await emailInvitations([{ email: data.email, token: created.token }], { name: family?.name ?? "" }, user.id)) > 0;
  }
  return { id: created.id as string, token: created.token as string, emailed };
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
  const user = await getUser();
  if (!user) throw new Error(await actionError("notLoggedIn"));

  const joined = await acceptInvitation(token, user, userData);
  revalidatePath("/dashboard");
  return joined;
}
