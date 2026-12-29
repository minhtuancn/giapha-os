/* eslint-disable @next/next/no-img-element */
"use client";

import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { ThumbsUp, Heart, Smiley, SmileyNervous, HandsPraying, ChatCircleDots, ShareNetwork, Check, Flag } from "@phosphor-icons/react";

export interface FeedPost {
  id: string;
  content: string;
  image_url?: string | null;
  created_at: string;
  family_id: string;
  group_id?: string | null;
  author?: { full_name?: string } | null;
  group?: { name?: string } | null;
  _familyName?: string;
}

interface PostComment {
  id: string;
  content: string;
  created_at: string;
  author?: { full_name?: string } | null;
}

interface PostCardProps {
  post: FeedPost;
  familyName?: string;
  onChanged?: () => void;
}

const REACTIONS = [
  { type: "like", icon: ThumbsUp, labelKey: "reactLike" },
  { type: "love", icon: Heart, labelKey: "reactLove" },
  { type: "laugh", icon: Smiley, labelKey: "reactLaugh" },
  { type: "sad", icon: SmileyNervous, labelKey: "reactSad" },
  { type: "prayer", icon: HandsPraying, labelKey: "reactPrayer" },
] as const;

/**
 * PostCard — a single post with reaction buttons and a comment section.
 * Used by the news feed, group detail, and public group pages.
 */
export default function PostCard({ post, familyName, onChanged }: PostCardProps) {
  const t = useTranslations("social");
  // The feed mixes families; act in the one the post belongs to.
  const familyId = post.family_id;
  const postFetch = useCallback((url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    headers.set("x-family-id", familyId);
    return customFetch(url, { ...init, headers });
  }, [familyId]);
  const [reactions, setReactions] = useState<Record<string, number>>({});
  const [myReaction, setMyReaction] = useState<string | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [copied, setCopied] = useState(false);
  const [now] = useState(() => Date.now());

  const loadComments = useCallback(() => {
    const id = window.setTimeout(() => {
      void postFetch(`/api/v1/posts/${encodeURIComponent(post.id)}/comments`, { credentials: "include" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => { if (data) setComments((data as { comments: PostComment[] }).comments ?? []); })
        .catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(id);
  }, [post.id, postFetch]);

  useEffect(() => {
    return loadComments();
  }, [loadComments]);

  const toggleReaction = async (type: string) => {
    try {
      const res = await postFetch(`/api/v1/posts/${encodeURIComponent(post.id)}/reactions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reacted: boolean; type: string };
        setReactions((prev) => {
          const next = { ...prev };
          if (data.reacted) next[data.type] = (next[data.type] ?? 0) + 1;
          else if (next[data.type]) next[data.type] = Math.max(0, (next[data.type] ?? 0) - 1);
          return next;
        });
        setMyReaction(data.reacted ? data.type : null);
        onChanged?.();
      }
    } catch { /* non-fatal */ }
  };

  const toggleComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) loadComments();
  };

  const addComment = async () => {
    if (!commentText.trim()) return;
    try {
      const res = await postFetch(`/api/v1/posts/${encodeURIComponent(post.id)}/comments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      if (res.ok) {
        setCommentText("");
        loadComments();
      }
    } catch { /* non-fatal */ }
  };

  const sharePost = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + "/dashboard/feed?post=" + post.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const timeAgo = (iso: string) => {
    const diff = now - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t("justNow");
    if (mins < 60) return t("minutesAgo", { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t("hoursAgo", { count: hours });
    const days = Math.floor(hours / 24);
    return t("daysAgo", { count: days });
  };

  const totalReactions = Object.values(reactions).reduce((a, b) => a + b, 0);

  return (
    <article className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5">
      <p className="text-sm text-stone-700 dark:text-stone-200 whitespace-pre-wrap break-words">{post.content}</p>
      {post.image_url && <img src={post.image_url} alt="" loading="lazy" className="mt-3 max-h-96 w-full rounded-xl object-cover" />}
      <footer className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
        {familyName && <span className="font-medium text-stone-500 dark:text-stone-300">{familyName}</span>}
        {post.group?.name && (<span>· {post.group.name}</span>)}
        <span>·</span>
        <span>{post.author?.full_name ?? t("unknownAuthor")}</span>
        <span>·</span>
        <span>{timeAgo(post.created_at)}</span>
      </footer>

      <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-700 flex flex-wrap items-center gap-1">
        {REACTIONS.map((r) => {
          const IconCmp = r.icon;
          const active = myReaction === r.type;
          const count = reactions[r.type] ?? 0;
          return (
            <button
              key={r.type}
              type="button"
              onClick={() => void toggleReaction(r.type)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                  : "text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-700"
              }`}
              aria-label={t(r.labelKey)}
            >
              <IconCmp weight={active ? "fill" : "duotone"} className="size-4" />
              {count > 0 ? count : ""}
            </button>
          );
        })}
        {totalReactions > 0 && <span className="text-xs text-stone-500 dark:text-stone-400">{totalReactions}</span>}
        <button
          type="button"
          onClick={() => void sharePost()}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-700 transition-colors"
        >
          {copied ? <Check weight="bold" className="size-4 text-teal-600 dark:text-teal-400" /> : <ShareNetwork weight="duotone" className="size-4" />} {copied ? t("copied") : t("share")}
        </button>
        <button
          type="button"
          onClick={async () => {
            const reason = window.prompt(t("reportPrompt"));
            if (!reason || !reason.trim()) return;
            await postFetch(`/api/v1/posts/${encodeURIComponent(post.id)}/report`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() }) });
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-500 dark:text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 transition-colors dark:hover:text-rose-400"
          aria-label={t("reportPost")}
        >
          <Flag weight="duotone" className="size-4" />
        </button>
        <button
          type="button"
          onClick={toggleComments}
          className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-700 transition-colors"
        >
          <ChatCircleDots weight="duotone" className="size-4" /> {t("comments", { count: comments.length })}
        </button>
      </div>

      {showComments && (
        <div className="mt-3 space-y-3">
          {comments.length > 0 && (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li key={c.id} className="rounded-xl bg-stone-50 dark:bg-stone-700/40 px-3 py-2">
                  <p className="text-sm text-stone-700 dark:text-stone-200">{c.content}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{c.author?.full_name ?? t("unknownAuthor")} · {timeAgo(c.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void addComment(); }}
              placeholder={t("commentPlaceholder")}
              className="flex-1 min-h-[36px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="button"
              onClick={() => void addComment()}
              className="min-h-[36px] rounded-lg px-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 transition-colors"
            >
              {t("post")}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
