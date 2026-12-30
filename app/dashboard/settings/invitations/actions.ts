"use server";

import { actionError } from "@/utils/actionError";
import { randomBytes } from "crypto";
import { getActiveFamilyDb, getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { acceptInvitation } from "@/lib/invitations/accept";
import { emailInvitations } from "@/lib/notifications/invitations";
import { revalidatePath } from "next/cache";

const EXTEND_DAYS = 30;
const MORE_USES = 5;
const MOST_USES = 100;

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

  if (data.branch_id) {
    const { data: branch } = await db.from("branches").select("id").eq("id", data.branch_id).maybeSingle();
    if (!branch) throw new Error("Unauthorized");
  }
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
      max_uses: Math.min(MOST_USES, Math.max(1, Math.trunc(Number(data.max_uses)) || 1)),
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

/** Pauses or resumes an invitation, or lets it run longer or for more people. */
export async function changeInvitation(id: string, change: "pause" | "resume" | "extend" | "more"): Promise<void> {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) throw new Error("Unauthorized");

  const db = await getActiveFamilyDb();
  const { data: invitation } = await db.from("invitations").select("max_uses, expires_at").eq("id", id).maybeSingle();
  if (!invitation) throw new Error("Unauthorized");
  // From today for one that has already ended.
  const from = Math.max(Date.now(), new Date(invitation.expires_at ?? 0).getTime());
  const values = {
    pause: { paused_at: new Date().toISOString() },
    resume: { paused_at: null },
    extend: { expires_at: new Date(from + EXTEND_DAYS * 86_400_000).toISOString() },
    more: { max_uses: Math.min(MOST_USES, invitation.max_uses + MORE_USES) },
  }[change];
  if (!values) throw new Error("Unauthorized");
  const { error } = await db.from("invitations").update(values).eq("id", id).execute();
  if (error) throw new Error(error);
  revalidatePath("/dashboard/settings/invitations");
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
