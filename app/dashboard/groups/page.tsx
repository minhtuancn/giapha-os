import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import GroupsClient from "@/components/groups/GroupsClient";

export const metadata = { title: "Nhóm" };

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
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">{t("groupsTitle")}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{t("groupsSubtitle")}</p>
        </div>
        <GroupsClient
          families={(families ?? []).map((f: { id: string; name: string; slug: string }) => ({ id: f.id, name: f.name, slug: f.slug }))}
        />
      </div>
    </main>
  );
}
