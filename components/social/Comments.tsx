"use client";

import { PaperPlaneTilt, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useCallback, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import PersonPhoto from "@/components/PersonPhoto";
import { useLoad } from "@/hooks/useLoad";
import type { FeedComment, FeedPost } from "@/lib/feed/types";
import { readableError } from "@/utils/readableError";
import { socialRequest } from "./request";
import TimeAgo from "./TimeAgo";

/** What was said about a post. Loaded again whenever the number of comments changes. */
export default function Comments({ post, onCount }: { post: FeedPost; onCount: (count: number) => void }) {
  const t = useTranslations("social");
  const { id, family_id: familyId, comment_count: count } = post;
  const url = `/api/v1/posts/${id}/comments`;
  const [comments, setComments] = useState<FeedComment[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      // Named here so that a new count asks again.
      void count;
      setComments((await socialRequest<{ comments: FeedComment[] }>(familyId, url)).comments);
      setError("");
    } catch (failure) {
      setError(readableError(failure, t("loadFailed")));
    }
  }, [familyId, url, count, t]);
  useLoad(load);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      const { comment } = await socialRequest<{ comment: FeedComment }>(familyId, url, "POST", { content: text.trim() });
      setComments((shown) => [...(shown ?? []), comment]);
      setText("");
      onCount(count + 1);
    } catch (failure) {
      setError(readableError(failure, t("commentFailed")));
    } finally {
      setSending(false);
    }
  };
  const remove = async (commentId: string) => {
    setLeaving(null);
    try {
      await socialRequest(familyId, `${url}?comment=${commentId}`, "DELETE");
      setComments((shown) => (shown ?? []).filter((comment) => comment.id !== commentId));
      onCount(Math.max(0, count - 1));
    } catch (failure) {
      setError(readableError(failure, t("deleteFailed")));
    }
  };

  return (
    <div className="space-y-3 border-t border-stone-100 px-4 py-3 sm:px-5 dark:border-stone-700">
      {comments === null && !error && <p className="text-sm text-stone-500 dark:text-stone-400">{t("loading")}</p>}
      {comments && comments.length > 0 && (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="flex items-start gap-2">
              <PersonPhoto src={comment.author.avatar_url} gender={comment.author.gender} className="size-9" />
              <div className="min-w-0 flex-1">
                <div className="inline-block max-w-full rounded-2xl bg-stone-100 px-3 py-2 dark:bg-stone-700/60">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{comment.author.full_name ?? t("unknownAuthor")}</p>
                  <p className="whitespace-pre-wrap break-words text-base text-stone-800 dark:text-stone-200">{comment.content}</p>
                </div>
                <TimeAgo time={comment.created_at} className="ml-3 block text-xs text-stone-500 dark:text-stone-400" />
              </div>
              {comment.can_delete && (
                <button
                  type="button"
                  onClick={() => setLeaving(comment.id)}
                  aria-label={t("deleteComment")}
                  title={t("deleteComment")}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-rose-50 hover:text-rose-700 dark:text-stone-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                >
                  <Trash className="size-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <form onSubmit={send} className="flex gap-2">
        <input
          value={text}
          maxLength={2000}
          onChange={(event) => setText(event.target.value)}
          placeholder={t("commentPlaceholder")}
          aria-label={t("commentPlaceholder")}
          className="min-h-11 min-w-0 flex-1 rounded-full border border-stone-300 bg-white px-4 text-base focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-stone-600 dark:bg-stone-900"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          aria-label={t("sendComment")}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
        >
          <PaperPlaneTilt weight="fill" className="size-5" aria-hidden="true" />
        </button>
      </form>
      <ConfirmModal open={leaving !== null} onClose={() => setLeaving(null)} onConfirm={() => leaving && void remove(leaving)} title={t("deleteCommentConfirm")} confirmText={t("delete")} variant="danger" />
    </div>
  );
}
