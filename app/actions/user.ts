"use server";
import { actionError } from "@/utils/actionError";
import { getAuth } from "@/lib/auth";
import { issueResetToken } from "@/lib/auth/local-auth";
import { revokeAllTokens } from "@/lib/auth/revocation";
import { getDb } from "@/lib/db";

import { UserRole } from "@/types";
import { getIsAdmin, getProfile } from "@/utils/auth/queries";
import { revalidatePath } from "next/cache";

async function requireAdmin() {
  const isAdmin = await getIsAdmin();
  if (!isAdmin) throw new Error("Unauthorized: Admin role required");
}

/** Why the current admin may not change this account, or null when they may. */
async function accountGuard(userId: string): Promise<string | null> {
  const me = await getProfile();
  if (!me) return await actionError("noPermission");
  if (me.id === userId) return await actionError("ownAccount");
  const target = await getProfile(userId);
  if (!target) return await actionError("accountNotFound");
  if (target.role === "super_admin" && me.role !== "super_admin") return await actionError("noPermission");
  return null;
}

export async function changeUserRole(userId: string, newRole: UserRole) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  if (!["admin", "editor", "member"].includes(newRole)) return { error: await actionError("invalidRole") };
  const denied = await accountGuard(userId);
  if (denied) return { error: denied };
  const { error } = await getDb()
    .from("profiles")
    .update({ role: newRole, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .execute();

  if (error) {
    console.error("Failed to change user role:", error);
    return { error };
  }

  revalidatePath("/dashboard/users");
  return { success: true };
}

export async function deleteUser(userId: string) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const denied = await accountGuard(userId);
  if (denied) return { error: denied };
  const db = getDb();
  const { count: ownedFamilies } = await db
    .from("family_members")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "owner")
    .execute();
  if (ownedFamilies) {
    return { error: await actionError("accountOwnsFamily") };
  }

  const error = await db
    .transaction(async (tx) => {
      // The sign-in account cascades to sessions and tokens. The profile row is
      // kept, deactivated, because the audit log refers to it.
      const steps = [
        await tx.from("family_members").delete().eq("user_id", userId).execute(),
        await tx
          .from("profiles")
          .update({ is_active: false, account_status: "deleted", linked_person_id: null })
          .eq("id", userId)
          .execute(),
        await tx.from("auth_users").delete().eq("id", userId).execute(),
      ];
      const failed = steps.find((step) => step.error);
      if (failed) throw new Error(failed.error);
      return undefined;
    })
    .catch(async (e: unknown) => (e instanceof Error ? e.message : await actionError("deleteAccountFailed")));

  if (error) {
    console.error("Failed to delete user:", error);
    return { error };
  }

  revalidatePath("/dashboard/users");
  return { success: true };
}

export async function adminCreateUser(formData: FormData) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const email = formData.get("email")?.toString();
  const password = formData.get("password")?.toString();
  const role = formData.get("role")?.toString() || "member";

  if (role !== "admin" && role !== "editor" && role !== "member") {
    return { error: await actionError("invalidRole") };
  }

  const isActiveStr = formData.get("is_active")?.toString();
  const isActive = isActiveStr === "false" ? false : true;

  if (!email || !password) {
    return { error: await actionError("emailAndPasswordRequired") };
  }

  if (password.length < 8) {
    return { error: await actionError("passwordTooShort") };
  }

  const created = await getAuth().createUser(email, password);
  if (created.error || !created.user) {
    return { error: created.error ?? (await actionError("createAccountFailed")) };
  }

  const { error } = await getDb()
    .from("profiles")
    .upsert({
      id: created.user.id,
      full_name: formData.get("full_name")?.toString().trim() || null,
      role,
      is_active: isActive,
      account_status: isActive ? "active" : "pending",
    })
    .execute();

  if (error) {
    console.error("Failed to create user:", error);
    return { error };
  }

  revalidatePath("/dashboard/users");
  return { success: true };
}

export async function toggleUserStatus(userId: string, newStatus: boolean) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const denied = await accountGuard(userId);
  if (denied) return { error: denied };
  const { error } = await getDb()
    .from("profiles")
    .update({
      is_active: newStatus,
      ...(newStatus ? { account_status: "active" } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .execute();

  if (error) {
    console.error("Failed to change user status:", error);
    return { error };
  }
  if (!newStatus) await revokeAllTokens(userId);

  revalidatePath("/dashboard/users");
  return { success: true };
}

export async function approveUser(userId: string) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const denied = await accountGuard(userId);
  if (denied) return { error: denied };
  const db = getDb();
  const { error } = await db
    .from("profiles")
    .update({
      account_status: "active",
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .execute();

  if (error) return { error };
  revalidatePath("/dashboard/users");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function rejectUser(userId: string) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const db = getDb();
  const { error } = await db
    .from("profiles")
    .update({
      account_status: "rejected",
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .execute();

  if (error) return { error };
  revalidatePath("/dashboard/users");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function batchApproveUsers(userIds: string[]) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const db = getDb();
  const { error } = await db
    .from("profiles")
    .update({
      account_status: "active",
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .in("id", userIds)
    .execute();

  if (error) return { error };
  revalidatePath("/dashboard/users");
  revalidatePath("/dashboard");
  return { success: true };
}

/** A link with which someone who has forgotten the password chooses a new one; for passing on while no email is set up. */
export async function createResetLink(userId: string): Promise<{ path: string } | { error: string }> {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const denied = await accountGuard(userId);
  if (denied) return { error: denied };
  try {
    return { path: `/reset-password?token=${await issueResetToken(userId, 24 * 60 * 60 * 1000)}` };
  } catch {
    return { error: await actionError("saveFailed") };
  }
}

export async function linkUserToPerson(userId: string, personId: string | null) {
  try { await requireAdmin(); } catch { return { error: await actionError("noPermission") }; }
  const db = getDb();
  if (personId) {
    const { data: taken } = await db.from("profiles").select("id").eq("linked_person_id", personId).neq("id", userId).neq("account_status", "deleted").limit(1).execute();
    if (taken?.length) return { error: await actionError("personTaken") };
  }
  const { error } = await db
    .from("profiles")
    .update({ linked_person_id: personId, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .execute();
  if (error) return { error };
  revalidatePath("/dashboard/users");
  return { success: true };
}
