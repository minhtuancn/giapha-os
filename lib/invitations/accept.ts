import { actionError } from "@/utils/actionError";
import { getDb } from "@/lib/db";

/** Whether this address could join with the invitation, before there is an account. */
export async function isUsableInvitation(token: unknown, email: unknown): Promise<boolean> {
  if (typeof token !== "string" || !token) return false;
  const { data: inv } = await getDb()
    .from("invitations")
    .select("email, expires_at, uses_count, max_uses")
    .eq("token", token)
    .maybeSingle();
  if (!inv || inv.uses_count >= inv.max_uses) return false;
  if (inv.expires_at && new Date(inv.expires_at) < new Date()) return false;
  return !inv.email || inv.email.toLowerCase() === String(email).toLowerCase();
}

/**
 * Adds an account to the family that invited it and activates the account: the
 * invitation stands in for an administrator's approval. Throws a message for
 * the person when the invitation cannot be used.
 */
export async function acceptInvitation(
  token: string,
  user: { id: string; email?: string | null },
  userData: { full_name?: string; phone_number?: string } = {},
): Promise<{ family_id: string; branch_id: string | null }> {
  const db = getDb();

  const { data: inv } = await db
    .from("invitations")
    .select("*, branch:branches(family_id)")
    .eq("token", token)
    .maybeSingle();

  if (!inv) throw new Error(await actionError("inviteInvalid"));
  if (inv.expires_at && new Date(inv.expires_at) < new Date())
    throw new Error(await actionError("inviteExpired"));
  if (inv.email && inv.email.toLowerCase() !== user.email?.toLowerCase())
    throw new Error(await actionError("inviteOtherEmail"));

  // Invitations created before family_id existed belong to their branch's family.
  const familyId: string | null = inv.family_id ?? inv.branch?.family_id ?? null;
  if (!familyId) throw new Error(await actionError("inviteNoFamily"));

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
      if (used.count !== 1) throw new Error(await actionError("inviteUsedUp"));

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
        ...(userData.full_name?.trim() ? { full_name: userData.full_name.trim() } : {}),
        ...(userData.phone_number?.trim() ? { phone_number: userData.phone_number.trim() } : {}),
        onboarding_completed: true,
        invited_via_token: token,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id)
      .execute();
    if (error) throw new Error(error);
  });

  return { family_id: familyId, branch_id: inv.branch_id };
}
