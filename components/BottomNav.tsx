"use client";

import { DotsNine } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useUser } from "@/components/UserProvider";
import { findActive, visibleSections, visibleTabs } from "@/components/navConfig";

/** Open the phone menu; MobileSidebar listens for the event. */
export function openMobileSidebar() {
  window.dispatchEvent(new CustomEvent("giapha:open-mobile-sidebar"));
}

const ITEM_CLASS =
  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors";

/** The five places: four areas used most, and the rest behind a button. */
export default function BottomNav() {
  const viewer = useUser();
  const [places, more] = visibleSections(viewer);
  const active = findActive(usePathname())?.item;
  const inMore = active ? more.items.includes(active) : false;
  const t = useTranslations();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-stone-800 dark:bg-stone-900/95 no-export"
      aria-label={t("nav.quick")}
      data-testid="bottom-nav"
    >
      <div className="grid grid-cols-5">
        {places.items.map((item) => {
          const { labelKey, shortKey, icon: Icon } = item;
          const current = item === active;
          return (
            <Link
              key={labelKey}
              href={visibleTabs(item, viewer)[0].href}
              aria-current={current ? "page" : undefined}
              className={`${ITEM_CLASS} ${current ? "text-teal-700 dark:text-teal-300" : "text-stone-600 dark:text-stone-300"}`}
            >
              <span className={`rounded-full px-4 py-0.5 transition-colors ${current ? "bg-teal-100 dark:bg-teal-900/50" : ""}`}>
                <Icon weight={current ? "fill" : "duotone"} className="size-6" aria-hidden="true" />
              </span>
              <span className="max-w-full text-center leading-tight">{t(shortKey ?? labelKey)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={openMobileSidebar}
          aria-haspopup="dialog"
          className={`${ITEM_CLASS} ${inMore ? "text-teal-700 dark:text-teal-300" : "text-stone-600 dark:text-stone-300"}`}
        >
          <span className={`rounded-full px-4 py-0.5 ${inMore ? "bg-teal-100 dark:bg-teal-900/50" : ""}`}>
            <DotsNine weight="bold" className="size-6" aria-hidden="true" />
          </span>
          <span>{t("nav.more")}</span>
        </button>
      </div>
    </nav>
  );
}
