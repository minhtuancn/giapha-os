import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import PageFrame from "@/components/PageFrame";
import type { Invitation } from "@/types";
import { getAccountNames } from "@/utils/accountNames";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import InvitationManager from "./InvitationManager";

export default async function InvitationsPage() {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");

  const t = await getTranslations("invitations");
  const db = await getActiveFamilyDb();
  const [{ data: invitations }, { data: branches }] = await Promise.all([
    db.from("invitations").select("*").order("created_at", { ascending: false }).execute(),
    db.from("branches").select("id, name").order("name").execute(),
  ]);
  const list = (invitations ?? []) as Invitation[];
  const { data: uses } = list.length ? await db.from("invitation_uses").select("invitation_id, user_id").in("invitation_id", list.map(({ id }) => id)).execute() : { data: [] };
  const used = (uses ?? []) as Array<{ invitation_id: string; user_id: string }>;
  const names = await getAccountNames(used.map(({ user_id }) => user_id));

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";

  return (
    <PageFrame width="reading" title={t("title")} description={t("description")}>
      <InvitationManager
        invitations={list.map((invitation) => ({
          ...invitation,
          usedBy: used.filter(({ invitation_id }) => invitation_id === invitation.id).map(({ user_id }) => names.get(user_id) ?? t("deletedAccount")),
        }))}
        branches={branches ?? []}
        baseUrl={`${protocol}://${host}`}
      />
    </PageFrame>
  );
}
