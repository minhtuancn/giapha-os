import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import NewsFeed from "@/components/social/NewsFeed";
import { feedPage } from "@/lib/feed/page";
import { getReader } from "@/lib/feed/reader";
import { getProfile, getUser } from "@/utils/auth/queries";

interface Props {
  searchParams: Promise<{ post?: string | string[] }>;
}

export default async function NewsFeedPage({ searchParams }: Props) {
  const user = await getUser();
  if (!user) redirect("/login");
  const [{ post }, t, profile] = await Promise.all([searchParams, getTranslations("social"), getProfile()]);
  const postId = typeof post === "string" ? post : undefined;
  const reader = await getReader(user.id, profile?.role);
  const initial = await feedPage(reader, { postId });

  return (
    <main className="min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-800 dark:text-stone-100">{t("feedTitle")}</h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{t("feedSubtitle")}</p>
        </div>
        <NewsFeed key={postId} families={[...reader.families].map(([id, { name }]) => ({ id, name }))} initial={initial} postId={postId} />
      </div>
    </main>
  );
}
