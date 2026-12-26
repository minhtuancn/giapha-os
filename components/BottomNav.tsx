"use client";

import { CalendarDots, FlowerLotus, House, List, TreeStructure } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { findActive } from "@/components/navConfig";

/** Open the phone menu; MobileSidebar listens for the event. */
export function openMobileSidebar() {
  window.dispatchEvent(new CustomEvent("giapha:open-mobile-sidebar"));
}

const ITEMS = [
  { href: "/dashboard", labelKey: "nav.home", area: "nav.dashboard", icon: House },
  { href: "/dashboard/tree", labelKey: "nav.tree", area: "nav.tree", icon: TreeStructure },
  { href: "/dashboard/graves", labelKey: "nav.graves", area: "nav.graves", icon: FlowerLotus },
  { href: "/dashboard/events", labelKey: "nav.events", area: "nav.eventsAndCalendar", icon: CalendarDots },
];

const ITEM_CLASS =
  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors";

/** The four areas used most, and the menu, within reach of a thumb. */
export default function BottomNav() {
  const active = findActive(usePathname())?.item.labelKey;
  const t = useTranslations();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-stone-800 dark:bg-stone-900/95 no-export"
      aria-label={t("nav.quick")}
      data-testid="bottom-nav"
    >
      <div className="grid grid-cols-5">
        {ITEMS.map(({ href, labelKey, area, icon: Icon }) => {
          const current = area === active;
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={`${ITEM_CLASS} ${current ? "text-teal-700 dark:text-teal-300" : "text-stone-500 dark:text-stone-400"}`}
            >
              <span className={`rounded-full px-4 py-0.5 transition-colors ${current ? "bg-teal-100 dark:bg-teal-900/50" : ""}`}>
                <Icon weight={current ? "fill" : "duotone"} className="size-6" aria-hidden="true" />
              </span>
              <span className="max-w-full truncate px-1">{t(labelKey)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={openMobileSidebar}
          aria-haspopup="dialog"
          className={`${ITEM_CLASS} text-stone-500 dark:text-stone-400`}
        >
          <span className="px-4 py-0.5">
            <List weight="bold" className="size-6" aria-hidden="true" />
          </span>
          <span>{t("common.menu")}</span>
        </button>
      </div>
    </nav>
  );
}
