"use client";

import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import PostCard from "./PostCard";
import { PaperPlaneTilt, ImageSquare } from "@phosphor-icons/react";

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
  const [query, setQuery] = useState("");
  const [searchText, setSearchText] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [highlightPost, setHighlightPost] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [activeFamily, setActiveFamily] = useState(families[0]?.id ?? "");

  const load = useCallback(async (search = "", before: string | null = null) => {
    const all: FeedPost[] = [];
    let more = false;
    let next: string | null = null;
    for (const family of families) {
      try {
        let url = `/api/v1/posts?family_id=${encodeURIComponent(family.id)}&limit=20`;
        if (search) url += `&q=${encodeURIComponent(search)}`;
        if (before) url += `&before=${encodeURIComponent(before)}`;
        const res = await customFetch(url, { credentials: "include", headers: { "x-family-id": family.id } });
        if (res.ok) {
          const data = (await res.json()) as { posts: FeedPost[]; hasMore?: boolean; nextBefore?: string | null };
          all.push(...(data.posts ?? []));
          if (data.hasMore) { more = true; next = data.nextBefore ?? null; }
        }
      } catch { /* skip family */ }
    }
    all.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setPosts(before ? (prev) => { const seen = new Set(prev.map((p) => p.id)); return [...prev, ...all.filter((p) => !seen.has(p.id))]; } : all);
    setHasMore(more);
    setNextBefore(next);
    setLoading(false);
  }, [families]);

  useEffect(() => {
    // Defer the async load so setState happens after the effect body.
    const id = window.setTimeout(() => {
      void load();
      const params = new URLSearchParams(window.location.search);
      const p = params.get("post");
      if (p) setHighlightPost(p);
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const uploadImage = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await customFetch("/api/v1/posts/upload", { method: "POST", credentials: "include", body: form });
      if (res.ok) setImageUrl(((await res.json()) as { url?: string }).url ?? null);
    } catch { /* non-fatal */ } finally { setUploading(false); }
  };

  const createPost = async () => {
    if (!content.trim()) return;
    const target = activeFamily || families[0]?.id;
    if (!target) return;
    try {
      const res = await customFetch("/api/v1/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "x-family-id": target },
        body: JSON.stringify({ family_id: target, content: content.trim(), image_url: imageUrl }),
      });
      if (res.ok) {
        setContent("");
        setImageUrl(null);
        void load();
      }
    } catch { /* non-fatal */ }
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="flex gap-2">
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setQuery(searchText.trim()); void load(searchText.trim()); } }}
          placeholder={t("searchPosts")}
          className="flex-1 min-h-[40px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <button
          type="button"
          onClick={() => { setQuery(searchText.trim()); void load(searchText.trim()); }}
          className="min-h-[40px] rounded-lg px-4 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors"
        >
          {t("search")}
        </button>
      </div>

      {/* Composer */}
      <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("postPlaceholder")}
            rows={2}
            className="flex-1 rounded-lg px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg px-3 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700 cursor-pointer border border-stone-200 dark:border-stone-600">
              <ImageSquare weight="duotone" className="size-4" /> {uploading ? t("uploading") : t("addImage")}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage(f); }} />
            </label>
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
        <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-8">{t("loading")}</p>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
          {t("noPosts")}
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <div key={post.id} className={highlightPost === post.id ? "ring-2 ring-amber-400 rounded-2xl" : ""}>
              <PostCard key={post.id} post={post} familyName={familyMap[post.family_id]} onChanged={() => void load()} />
            </div>
          ))}
          {hasMore && (
            <button
              type="button"
              onClick={() => void load(query, nextBefore)}
              className="w-full min-h-[40px] rounded-xl text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors border border-teal-200/60 dark:border-teal-800/60"
            >
              {t("loadMore")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
