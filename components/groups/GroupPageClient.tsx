"use client";

import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import PostCard from "@/components/social/PostCard";
import type { FeedPost } from "@/lib/feed/types";
import ShareCard from "@/components/ShareCard";

interface GroupPageClientProps {
  groupId: string;
  groupSlug: string;
  isMember: boolean;
  initialPublic: boolean;
}

/**
 * GroupPageClient — public group page: members see the group posts + QR;
 * non-members of public groups see only the info + QR (posts are private).
 */
export default function GroupPageClient({ groupId, groupSlug, isMember, initialPublic }: GroupPageClientProps) {
  const t = useTranslations("social");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupName, setGroupName] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await customFetch(`/api/v1/groups/${encodeURIComponent(groupId)}/posts`, { credentials: "include" });
          if (res.ok) {
            const data = (await res.json()) as { posts: FeedPost[]; group_name?: string };
            setPosts(data.posts ?? []);
            if (data.group_name) setGroupName(data.group_name);
          }
        } catch { /* non-fatal */ }
        setLoading(false);
      })();
    }, 0);
    return () => window.clearTimeout(id);
  }, [groupId]);

  // Non-members never see posts (even for public groups) — privacy first.
  const visiblePosts = isMember ? posts : [];

  return (
    <div className="space-y-6">
      <ShareCard
        url={`/groups/${groupSlug}`}
        name={t("groupShareName")}
        privateLink={!initialPublic}
      />
      {!isMember ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
          {t("groupJoinHint")}
        </div>
      ) : loading ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6">{t("loading")}</p>
      ) : visiblePosts.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6">{t("noPosts")}</p>
      ) : visiblePosts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          familyName={groupName}
          onChange={(next) => setPosts((all) => all.map((one) => (one.id === next.id ? next : one)))}
          onRemove={(id) => setPosts((all) => all.filter((one) => one.id !== id))}
        />
      ))}
    </div>
  );
}
