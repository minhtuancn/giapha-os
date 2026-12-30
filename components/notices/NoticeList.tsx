"use client";

import { Checks, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageFailed, PageLoading } from "@/components/PageState";
import { GROUP_NAMES, type NoticeGroup } from "@/utils/notices";
import NoticeRow from "./NoticeRow";
import { useNotices } from "./useNotices";

const STEP = 30;
type Shown = "all" | "unread" | NoticeGroup;

/** Every notification that is kept, by what it is about. */
export default function NoticeList() {
  const t = useTranslations("notifications");
  const [shown, setShown] = useState<Shown>("all");
  const [limit, setLimit] = useState(STEP);
  const only = shown === "all" ? "" : shown === "unread" ? "&unread=true" : `&group=${shown}`;
  const { notices, unread, failed, load, read, readAll, clearRead } = useNotices({ query: `limit=${limit}${only}` });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("show")}>
        {(["all", "unread", ...GROUP_NAMES] as Shown[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={shown === name}
            onClick={() => {
              setShown(name);
              setLimit(STEP);
            }}
            className="min-h-11 rounded-full border border-stone-300 bg-white px-4 text-base text-stone-800 aria-pressed:border-teal-700 aria-pressed:bg-teal-700 aria-pressed:font-semibold aria-pressed:text-white dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100 dark:aria-pressed:bg-teal-700"
          >
            {name === "all" ? t("all") : name === "unread" ? `${t("unread")}${unread ? ` (${unread})` : ""}` : t(`group.${name}`)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void readAll()} disabled={!unread} className="btn-secondary min-h-11 disabled:opacity-50">
          <Checks weight="bold" className="size-5" aria-hidden="true" />
          {t("markAllRead")}
        </button>
        <button type="button" onClick={() => window.confirm(t("clearConfirm")) && void clearRead()} disabled={!notices?.some((notice) => notice.is_read)} className="btn-secondary min-h-11 disabled:opacity-50">
          <Trash weight="duotone" className="size-5" aria-hidden="true" />
          {t("clearRead")}
        </button>
      </div>
      {!notices ? (
        failed ? <PageFailed message={t("loadFailed")} retry={t("again")} onRetry={() => void load()} /> : <PageLoading label={t("loading")} />
      ) : notices.length === 0 ? (
        <p className="card-base p-8 text-center text-base text-stone-600 dark:text-stone-300">{t("empty")}</p>
      ) : (
        <ul className="card-base divide-y divide-stone-100 overflow-hidden dark:divide-stone-700">
          {notices.map((notice) => (
            <li key={notice.id}>
              <NoticeRow notice={notice} onOpen={() => void (notice.is_read || read(notice.id))} />
            </li>
          ))}
        </ul>
      )}
      {notices && notices.length >= limit && limit < 100 && (
        <button type="button" onClick={() => setLimit((now) => Math.min(100, now + STEP))} className="btn-secondary min-h-11 w-full">
          {t("older")}
        </button>
      )}
    </section>
  );
}
