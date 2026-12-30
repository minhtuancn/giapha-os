"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let current = 0;
let timer: ReturnType<typeof setInterval> | undefined;

/** One clock for every date on the page; it moves on each half minute. */
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  timer ??= setInterval(() => {
    current = Date.now();
    listeners.forEach((listener) => listener());
  }, 30_000);
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
      current = 0;
    }
  };
}

const MINUTE = 60_000;

/** How long ago something was, or its date after a week. */
export default function TimeAgo({ time, className }: { time: string; className?: string }) {
  const t = useTranslations("social");
  const locale = useLocale();
  const now = useSyncExternalStore(subscribe, () => (current ||= Date.now()), () => 0);
  const date = new Date(time);
  const minutes = Math.max(0, Math.floor((now - date.getTime()) / MINUTE));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const inVietnam = { timeZone: "Asia/Ho_Chi_Minh" } as const;
  const text =
    now === 0 || days >= 7
      ? date.toLocaleDateString(locale, inVietnam)
      : minutes < 1
        ? t("justNow")
        : minutes < 60
          ? t("minutesAgo", { count: minutes })
          : hours < 24
            ? t("hoursAgo", { count: hours })
            : t("daysAgo", { count: days });
  return (
    <time dateTime={time} title={date.toLocaleString(locale, inVietnam)} suppressHydrationWarning className={className}>
      {text}
    </time>
  );
}
