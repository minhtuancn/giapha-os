import PageFrame from "@/components/PageFrame";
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
    <PageFrame width="reading" title={t("feedTitle")} description={t("feedSubtitle")}>
        <NewsFeed key={postId} families={[...reader.families].map(([id, { name }]) => ({ id, name }))} initial={initial} postId={postId} />
    </PageFrame>
  );
}
