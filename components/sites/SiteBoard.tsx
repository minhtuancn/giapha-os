"use client";

import { Trash } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { type FormEvent, useState, useTransition } from "react";
import { deletePost, writePost } from "@/app/actions/sites";
import type { SitePost, SiteResult } from "@/lib/sites/server";

/** News and questions about a cemetery: anyone reads, people with an account write. */
export default function SiteBoard({ siteId, posts, canWrite, canClean }: { siteId: string; posts: SitePost[]; canWrite: boolean; canClean: boolean }) {
  const t = useTranslations("sites");
  const format = useFormatter();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<SiteResult>, then?: () => void) =>
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false, error: "failed" }) as const);
      setError(result.ok ? null : t(`errors.${result.error}`));
      if (!result.ok) return;
      then?.();
      router.refresh();
    });
  const send = (event: FormEvent) => {
    event.preventDefault();
    if (body.trim()) run(() => writePost(siteId, body), () => setBody(""));
  };

  return (
    <section aria-labelledby="site-board" className="space-y-4">
      <div>
        <h2 id="site-board" className="text-lg font-bold text-stone-900 dark:text-stone-100">
          {t("board")}
        </h2>
        <p className="mt-1 text-base text-stone-600 dark:text-stone-300">{t("boardHint")}</p>
      </div>
      {canWrite && (
        <form onSubmit={send} className="space-y-2">
          <textarea rows={3} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} aria-label={t("write")} placeholder={t("write")} className="input-base w-full text-base" />
          <button type="submit" disabled={pending || !body.trim()} className="btn-primary min-h-11 disabled:opacity-60">
            {t("post")}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-base text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {posts.length === 0 && <p className="text-base text-stone-600 dark:text-stone-300">{t("noPosts")}</p>}
      <ul className="space-y-3">
        {posts.map(({ id, by, body: text, at, mine }) => (
          <li key={id} className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-stone-600 dark:text-stone-300">
                <span className="font-semibold text-stone-900 dark:text-stone-100">{by || t("someone")}</span> · {format.dateTime(new Date(at), { dateStyle: "medium" })}
              </p>
              <p className="mt-1 text-base break-words whitespace-pre-line text-stone-800 dark:text-stone-100">{text}</p>
            </div>
            {(mine || canClean) && (
              <button type="button" disabled={pending} onClick={() => confirm(t("confirmDeletePost")) && run(() => deletePost(siteId, id))} aria-label={t("deletePost")} className="btn min-h-11 min-w-11 shrink-0 px-2 disabled:opacity-60">
                <Trash weight="duotone" className="size-5" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
