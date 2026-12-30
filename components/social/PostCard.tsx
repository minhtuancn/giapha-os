/* eslint-disable @next/next/no-img-element */
"use client";

import { ChatCircleDots, DotsThree, Eye, EyeSlash, Flag, HandsPraying, Heart, type Icon, Link as LinkIcon, PencilSimple, PushPin, PushPinSlash, Smiley, SmileySad, ThumbsUp, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import PersonPhoto from "@/components/PersonPhoto";
import { type FeedPost, type PostPulse, type Reaction, REACTIONS } from "@/lib/feed/types";
import { readableError } from "@/utils/readableError";
import Comments from "./Comments";
import { socialRequest } from "./request";
import TimeAgo from "./TimeAgo";

const LOOKS: Record<Reaction, { icon: Icon; label: "reactLike" | "reactLove" | "reactLaugh" | "reactSad" | "reactPrayer"; color: string }> = {
  like: { icon: ThumbsUp, label: "reactLike", color: "text-teal-600 dark:text-teal-400" },
  love: { icon: Heart, label: "reactLove", color: "text-rose-600 dark:text-rose-400" },
  laugh: { icon: Smiley, label: "reactLaugh", color: "text-amber-600 dark:text-amber-400" },
  sad: { icon: SmileySad, label: "reactSad", color: "text-sky-700 dark:text-sky-400" },
  prayer: { icon: HandsPraying, label: "reactPrayer", color: "text-violet-700 dark:text-violet-400" },
};

/** The counts after pressing a reaction: the same one again takes it back, another one replaces it. */
export function press({ reactions, my_reaction: mine }: PostPulse, type: Reaction): Pick<PostPulse, "reactions" | "my_reaction"> {
  const next = { ...reactions };
  if (mine) next[mine] = Math.max(0, (next[mine] ?? 0) - 1);
  if (mine !== type) next[type] = (next[type] ?? 0) + 1;
  return { reactions: next, my_reaction: mine === type ? null : type };
}

interface PostCardProps {
  post: FeedPost;
  familyName?: string;
  /** Somebody followed a link to this post. */
  highlighted?: boolean;
  onChange: (post: FeedPost) => void;
  onRemove: (id: string) => void;
}

const MENU_ITEM = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-700";

/** A post with its reactions and comments; the list it stands in keeps its state. */
export default function PostCard({ post, familyName, highlighted = false, onChange, onRemove }: PostCardProps) {
  const t = useTranslations("social");
  const { id, family_id: familyId, reactions, my_reaction: mine } = post;
  const [open, setOpen] = useState(highlighted);
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<"read" | "edit" | "report">("read");
  const [draft, setDraft] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const url = `/api/v1/posts/${id}`;

  useEffect(() => {
    if (!menu) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const attempt = async (work: () => Promise<void>, failed: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
    } catch (error) {
      setNotice({ text: readableError(error, failed), bad: true });
    } finally {
      setBusy(false);
    }
  };
  const react = (type: Reaction) =>
    attempt(async () => {
      // Shown at once; the answer of the server has the last word.
      onChange({ ...post, ...press(post, type) });
      try {
        const now = await socialRequest<PostPulse>(familyId, `${url}/reactions`, "POST", { type });
        onChange({ ...post, reactions: now.reactions, my_reaction: now.my_reaction, comment_count: now.comment_count });
      } catch (error) {
        onChange(post);
        throw error;
      }
    }, t("reactFailed"));
  const copy = () =>
    attempt(async () => {
      setMenu(false);
      await navigator.clipboard.writeText(`${window.location.origin}/dashboard/feed?post=${id}`);
      setNotice({ text: t("copied") });
    }, t("copyFailed"));
  const save = () =>
    attempt(async () => {
      const content = draft.trim();
      if (mode === "edit") {
        await socialRequest(familyId, `/api/v1/posts?id=${id}`, "PATCH", { content });
        onChange({ ...post, content, edited: true });
      } else {
        await socialRequest(familyId, `${url}/report`, "POST", { reason: content });
        setNotice({ text: t("reportSent") });
      }
      setMode("read");
    }, t(mode === "edit" ? "saveFailed" : "reportFailed"));
  const hide = () =>
    attempt(async () => {
      setMenu(false);
      await socialRequest(familyId, `${url}/moderate`, "PATCH", { hidden: !post.is_hidden });
      onChange({ ...post, is_hidden: !post.is_hidden });
    }, t("saveFailed"));
  const pin = () =>
    attempt(async () => {
      setMenu(false);
      await socialRequest(familyId, `${url}/moderate`, "PATCH", { pinned: !post.pinned });
      onChange({ ...post, pinned: !post.pinned });
    }, t("saveFailed"));
  const remove = () =>
    attempt(async () => {
      await socialRequest(familyId, `/api/v1/posts?id=${id}`, "DELETE");
      setDeleting(false);
      onRemove(id);
    }, t("deleteFailed")).finally(() => setDeleting(false));
  const write = (next: "edit" | "report") => {
    setMenu(false);
    setNotice(null);
    setDraft(next === "edit" ? post.content : "");
    setMode(next);
  };

  const given = REACTIONS.filter((type) => (reactions[type] ?? 0) > 0);
  const total = given.reduce((sum, type) => sum + (reactions[type] ?? 0), 0);
  const author = post.author.full_name ?? t("unknownAuthor");

  return (
    <article className={`card-base ${highlighted ? "ring-2 ring-amber-400" : ""}`} aria-label={t("postBy", { name: author })}>
      {post.pinned && (
        <p className="flex items-center gap-2 border-b border-stone-100 px-4 py-2 text-sm font-semibold text-amber-800 sm:px-5 dark:border-stone-700 dark:text-amber-300">
          <PushPin weight="fill" className="size-4" aria-hidden="true" />
          {t("pinned")}
        </p>
      )}
      <header className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <PersonPhoto src={post.author.avatar_url} gender={post.author.gender} className="size-11" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-stone-900 dark:text-stone-100">{author}</p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-stone-500 dark:text-stone-400">
            <TimeAgo time={post.created_at} />
            {post.edited && <span>· {t("edited")}</span>}
            {familyName && <span className="min-w-0 truncate">· {familyName}</span>}
            {post.group && <span className="min-w-0 truncate">· {post.group.name}</span>}
          </p>
        </div>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label={t("postMenu")}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
            className="flex size-11 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-700"
          >
            <DotsThree weight="bold" className="size-6" aria-hidden="true" />
          </button>
          {menu && (
            <div className="absolute right-0 top-full z-20 w-64 rounded-xl border border-stone-200 bg-white p-1 shadow-lg dark:border-stone-600 dark:bg-stone-800">
              <button type="button" onClick={copy} className={MENU_ITEM}>
                <LinkIcon weight="duotone" className="size-5" aria-hidden="true" />
                {t("copyLink")}
              </button>
              {post.can_edit && (
                <button type="button" onClick={() => write("edit")} className={MENU_ITEM}>
                  <PencilSimple weight="duotone" className="size-5" aria-hidden="true" />
                  {t("editPost")}
                </button>
              )}
              {post.can_moderate && (
                <button type="button" onClick={pin} className={MENU_ITEM}>
                  {post.pinned ? <PushPinSlash weight="duotone" className="size-5" aria-hidden="true" /> : <PushPin weight="duotone" className="size-5" aria-hidden="true" />}
                  {t(post.pinned ? "unpinPost" : "pinPost")}
                </button>
              )}
              {post.can_moderate && (
                <button type="button" onClick={hide} className={MENU_ITEM}>
                  {post.is_hidden ? <Eye weight="duotone" className="size-5" aria-hidden="true" /> : <EyeSlash weight="duotone" className="size-5" aria-hidden="true" />}
                  {t(post.is_hidden ? "showPost" : "hidePost")}
                </button>
              )}
              {!post.can_edit && (
                <button type="button" onClick={() => write("report")} className={MENU_ITEM}>
                  <Flag weight="duotone" className="size-5" aria-hidden="true" />
                  {t("reportPost")}
                </button>
              )}
              {(post.can_edit || post.can_moderate) && (
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    setDeleting(true);
                  }}
                  className={`${MENU_ITEM} text-rose-700! dark:text-rose-300!`}
                >
                  <Trash weight="duotone" className="size-5" aria-hidden="true" />
                  {t("deletePost")}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {post.is_hidden && <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:mx-5 dark:bg-amber-950/40 dark:text-amber-200">{t("hiddenNote")}</p>}

      {mode === "edit" ? null : post.content && <p className="whitespace-pre-wrap break-words px-4 pt-3 text-base leading-relaxed text-stone-800 sm:px-5 dark:text-stone-100">{post.content}</p>}
      {mode !== "read" && (
        <div className="space-y-2 px-4 pt-3 sm:px-5">
          {mode === "report" && <p className="text-sm text-stone-600 dark:text-stone-300">{t("reportPrompt")}</p>}
          <textarea
            autoFocus
            value={draft}
            rows={mode === "edit" ? 4 : 2}
            maxLength={mode === "edit" ? 5000 : 500}
            aria-label={t(mode === "edit" ? "editPost" : "reportPost")}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-900"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMode("read")} className="btn min-h-11">
              {t("cancel")}
            </button>
            <button type="button" onClick={save} disabled={busy || (!draft.trim() && (mode === "report" || !post.image_url))} className="btn-primary min-h-11 disabled:opacity-50">
              {t(mode === "edit" ? "save" : "sendReport")}
            </button>
          </div>
        </div>
      )}
      {post.image_url && <img src={post.image_url} alt={t("photoOf", { name: author })} loading="lazy" className="mt-3 max-h-[32rem] w-full bg-stone-100 object-contain dark:bg-stone-900" />}

      {notice && (
        <p role={notice.bad ? "alert" : "status"} className={`px-4 pt-3 text-sm sm:px-5 ${notice.bad ? "text-rose-700 dark:text-rose-300" : "text-teal-700 dark:text-teal-300"}`}>
          {notice.text}
        </p>
      )}

      {(total > 0 || post.comment_count > 0) && (
        <div className="flex min-h-9 items-center gap-2 px-4 pt-2 text-sm text-stone-600 sm:px-5 dark:text-stone-300">
          {total > 0 && (
            <span className="flex items-center gap-1" aria-label={t("reactionCount", { count: total })}>
              {given.map((type) => {
                const { icon: Mark, color } = LOOKS[type];
                return <Mark key={type} weight="fill" className={`size-4 ${color}`} aria-hidden="true" />;
              })}
              <span aria-hidden="true">{total}</span>
            </span>
          )}
          {post.comment_count > 0 && (
            <button type="button" onClick={() => setOpen(!open)} className="ml-auto min-h-9 hover:underline">
              {t("comments", { count: post.comment_count })}
            </button>
          )}
        </div>
      )}

      <div className="mt-2 flex items-center border-t border-stone-100 px-2 py-1 sm:px-3 dark:border-stone-700">
        {REACTIONS.map((type) => {
          const { icon: Mark, label, color } = LOOKS[type];
          const active = mine === type;
          return (
            <button
              key={type}
              type="button"
              disabled={busy}
              aria-pressed={active}
              aria-label={t(label)}
              title={t(label)}
              onClick={() => react(type)}
              className={`flex size-11 items-center justify-center rounded-full hover:bg-stone-100 dark:hover:bg-stone-700 ${active ? `bg-stone-100 dark:bg-stone-700 ${color}` : "text-stone-500 dark:text-stone-400"}`}
            >
              <Mark weight={active ? "fill" : "duotone"} className="size-5" aria-hidden="true" />
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
        >
          <ChatCircleDots weight="duotone" className="size-5" aria-hidden="true" />
          {t("comment")}
        </button>
      </div>

      {open && <Comments post={post} onCount={(comment_count) => onChange({ ...post, comment_count })} />}
      <ConfirmModal open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title={t("deletePostConfirm")} description={t("deletePostHint")} confirmText={t("delete")} variant="danger" loading={busy} />
    </article>
  );
}
