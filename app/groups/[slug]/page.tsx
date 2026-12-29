import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { UsersThree, LockSimple } from "@phosphor-icons/react/ssr";
import GroupPageClient from "@/components/groups/GroupPageClient";

export default async function GroupPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = await getTranslations("social");
  const db = getDb();

  const { data: group } = await db
    .from("groups")
    .select("id, name, slug, description, avatar_url, is_public, family_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!group) notFound();

  // Determine viewer membership.
  const user = await getUser();
  let isMember = false;
  if (user) {
    const { data: membership } = await db
      .from("family_members")
      .select("family_id")
      .eq("user_id", user.id)
      .eq("family_id", (group as { family_id: string }).family_id)
      .maybeSingle();
    isMember = !!membership;
  }

  // Private groups are invisible to non-members.
  if (!isMember && !(group as { is_public: boolean }).is_public) notFound();

  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
                <UsersThree weight="duotone" className="size-6 text-teal-600 shrink-0 dark:text-teal-400" /> {group.name}
              </h1>
              {group.description && <p className="text-sm text-stone-500 dark:text-stone-400 mt-2">{group.description}</p>}
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 flex items-center gap-1.5">
                {group.is_public ? <UsersThree weight="duotone" className="size-3.5" /> : <LockSimple weight="duotone" className="size-3.5" />}
                {group.is_public ? t("groupPublic") : t("groupPrivate")}
              </p>
            </div>
          </div>
        </div>
        <GroupPageClient
          groupId={(group as { id: string }).id}
          groupSlug={slug}
          isMember={isMember}
          initialPublic={(group as { is_public: boolean }).is_public}
        />
      </div>
    </main>
  );
}
