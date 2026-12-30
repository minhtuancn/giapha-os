import PageFrame from "@/components/PageFrame";
import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import GroupsClient from "@/components/groups/GroupsClient";


export default async function GroupsPage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const t = await getTranslations("social");
  const db = getDb();

  const { data: memberships } = await db
    .from("family_members")
    .select("family_id, role")
    .eq("user_id", user.id)
    .execute();
  const familyIds = (memberships ?? []).map((m: { family_id: string }) => m.family_id);

  const { data: families } = await db
    .from("families")
    .select("id, name, slug")
    .in("id", familyIds)
    .eq("status", "active")
    .execute();

  // Load groups for each family (client fetches full details + posts).
  return (
    <PageFrame width="list" title={t("groupsTitle")} description={t("groupsSubtitle")}>
        <GroupsClient
          families={(families ?? []).map((f: { id: string; name: string; slug: string }) => ({ id: f.id, name: f.name, slug: f.slug }))}
        />
    </PageFrame>
  );
}
