import "server-only";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db";
import { acceptInvitation, isUsableInvitation } from "@/lib/invitations/accept";
import { referrerOf } from "@/lib/referral";
import { registrationOpen } from "@/lib/settings/registration";

export interface SocialIdentity {
  provider: string;
  accountId: string;
  email: string | null;
  /** Only an address the provider has checked may lead to an account that exists. */
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}
/** What the login page explains, see SOCIAL_NOTICES in LoginForm. */
export type SocialRefusal = "no_email" | "link_first" | "registration_closed" | "pending" | "disabled";
export type SocialResult =
  | { refused: SocialRefusal }
  | {
      user: { id: string; email: string };
      claims: { role: string; is_active: boolean; account_status: string };
      /** The family the invitation led to. */
      familyId?: string;
    };

async function insert(table: string, row: Record<string, unknown>) {
  const { error } = await getDb().from(table).insert(row).execute();
  if (error) throw new Error(error);
}

/**
 * The account behind a Google or Facebook sign-in. A new one waits for approval
 * like any other, unless the person came with an invitation.
 */
export async function accountOf(identity: SocialIdentity, invitation?: string, referral?: string): Promise<SocialResult> {
  const db = getDb();
  const link = (userId: string) => insert("accounts", {
    user_id: userId,
    provider: identity.provider,
    provider_account_id: identity.accountId,
    email: identity.email,
    avatar_url: identity.avatarUrl,
  });

  const { data: linked, error } = await db
    .from("accounts")
    .select("user_id")
    .eq("provider", identity.provider)
    .eq("provider_account_id", identity.accountId)
    .maybeSingle();
  if (error) throw new Error("Linked accounts cannot be read");

  let userId = linked?.user_id as string | undefined;
  if (!userId) {
    const email = identity.email?.toLowerCase().trim();
    if (!email) return { refused: "no_email" };
    const { data: known } = await db.from("auth_users").select("id").eq("email", email).maybeSingle();
    if (known) {
      if (!identity.emailVerified) return { refused: "link_first" };
      userId = known.id as string;
      await link(userId);
    } else {
      if (!(await registrationOpen()) && !(await isUsableInvitation(invitation, email))) return { refused: "registration_closed" };
      const { data: created, error: failed } = await db
        .from("auth_users")
        .insert({ email, password_hash: await bcrypt.hash(randomUUID() + randomUUID(), 10), has_password: false })
        .select("id")
        .single();
      if (failed || !created) throw new Error("The account cannot be made");
      userId = created.id as string;
      await insert("profiles", { id: userId, role: "member", is_active: false, account_status: "pending", full_name: identity.name?.slice(0, 200) ?? null, referred_by: await referrerOf(referral) });
      await link(userId);
    }
  }

  let familyId: string | undefined;
  if (invitation) {
    const { data: invited } = await db.from("auth_users").select("email").eq("id", userId).maybeSingle();
    try {
      // The provider checked this address, and it is the account's own.
      const emailProven = !!identity.emailVerified && identity.email?.toLowerCase().trim() === String(invited?.email ?? "").toLowerCase();
      familyId = (await acceptInvitation(invitation, { id: userId, email: invited?.email }, {}, { emailProven })).family_id;
    } catch (reason) {
      // Used up, or for somebody else: the invitation page says so to whoever may sign in.
      console.warn("Invitation not accepted at social sign-in:", reason);
    }
  }

  const [{ data: profile }, { data: user }] = await Promise.all([
    db.from("profiles").select("role, is_active, account_status").eq("id", userId).maybeSingle(),
    db.from("auth_users").select("email").eq("id", userId).maybeSingle(),
  ]);
  if (!profile || !user || profile.account_status === "pending") return { refused: "pending" };
  if (profile.account_status !== "active" || !profile.is_active) return { refused: "disabled" };
  return {
    user: { id: userId, email: user.email as string },
    claims: { role: (profile.role as string) || "member", is_active: true, account_status: "active" },
    ...(familyId ? { familyId } : {}),
  };
}

/** Adds a Google or Facebook account to the account of whoever is signed in. */
export async function linkIdentity(userId: string, identity: SocialIdentity): Promise<"linked" | "already_linked"> {
  const { data: known } = await getDb()
    .from("accounts")
    .select("user_id")
    .eq("provider", identity.provider)
    .eq("provider_account_id", identity.accountId)
    .maybeSingle();
  if (known) return known.user_id === userId ? "linked" : "already_linked";
  await insert("accounts", { user_id: userId, provider: identity.provider, provider_account_id: identity.accountId, email: identity.email, avatar_url: identity.avatarUrl });
  return "linked";
}
