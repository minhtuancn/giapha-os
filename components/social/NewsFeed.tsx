"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import PostCard from "./PostCard";
import { PaperPlaneTilt } from "@phosphor-icons/react";

interface FamilyOption { id: string; name: string }
interface FeedPost { id: string; content: string; created_at: string; family_id: string; group_id?: string | null; author?: { full_name?: string } | null; group?: { name?: string } | null }

interface NewsFeedProps { families: FamilyOption[] }

/**
 * NewsFeed — aggregated posts across all families the user belongs to.
 * Server enforces family privacy per request; this merges newest-first.
 */
export default function NewsFeed({ families }: NewsFeedProps) {
  const t = useTranslations("social");
  const familyMap = Object.fromEntries(families.map((f) => [f.id, f.name]));
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [activeFamily, setActiveFamily] = useState(families[0]?.id ?? "");

  const load = useCallback(async () => {
    const all: FeedPost[] = [];
    for (const family of families) {
      try {
        const res = await fetch(`/api/v1/posts?family_id=${encodeURIComponent(family.id)}&limit=20`, { credentials: "include" });
        if (res.ok) {
          const data = (await res.json()) as { posts: FeedPost[] };
          all.push(...(data.posts ?? []));
        }
      } catch { /* skip family */ }
    }
    all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setPosts(all.slice(0, 50));
    setLoading(false);
  }, [families]);

  useEffect(() => {
    // Defer the async load so setState happens after the effect body.
    const id = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const createPost = async () => {
    if (!content.trim()) return;
    const target = activeFamily || families[0]?.id;
    if (!target) return;
    try {
      const res = await fetch("/api/v1/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_id: target, content: content.trim() }),
      });
      if (res.ok) {
        setContent("");
        void load();
      }
    } catch { /* non-fatal */ }
  };

  return (
    <div className="space-y-4">
      {/* Composer */}
      <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-4">
        <div className="flex gap-2">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("postPlaceholder")}
            rows={2}
            className="flex-1 rounded-lg px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex flex-col gap-2">
            <select
              value={activeFamily}
              onChange={(e) => setActiveFamily(e.target.value)}
              className="min-h-[40px] rounded-lg px-2 text-xs bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
              aria-label={t("family")}
            >
              {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <button
              type="button"
              onClick={() => void createPost()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
            >
              <PaperPlaneTilt weight="duotone" className="size-4" /> {t("post")}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-stone-400 text-center py-8">{t("loading")}</p>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-400">
          {t("noPosts")}
        </div>
      ) : posts.map((post) => (
        <PostCard key={post.id} post={post} familyName={familyMap[post.family_id]} onChanged={() => void load()} />
      ))}
    </div>
  );
}
