"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { findActive, visibleTabs } from "@/components/navConfig";
import { useUser } from "@/components/UserProvider";

/** The pages of the current area, shown above each of them. */
export default function SectionTabs() {
  const pathname = usePathname();
  const t = useTranslations();
  const viewer = useUser();
  const activeRef = useRef<HTMLAnchorElement>(null);

  const active = findActive(pathname);
  const tabs = active ? visibleTabs(active.item, viewer) : [];

  // On a phone the current tab can start outside the visible part.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  if (!active || tabs.length < 2) return null;

  return (
    <nav
      aria-label={t(active.item.labelKey)}
      className="no-export border-b border-stone-200 bg-white/80 dark:border-stone-800 dark:bg-stone-900/80"
    >
      <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-6 lg:px-8">
        {tabs.map((tab) => {
          const current = tab.href === active.tab.href;
          return (
            <Link
              key={tab.href}
              ref={current ? activeRef : undefined}
              href={tab.href}
              aria-current={current ? "page" : undefined}
              className={`relative flex min-h-11 shrink-0 items-center whitespace-nowrap px-3 text-sm font-medium transition-colors ${
                current
                  ? "text-teal-700 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-teal-600 dark:text-teal-300"
                  : "text-stone-500 hover:text-teal-700 dark:text-stone-400 dark:hover:text-teal-300"
              }`}
            >
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
