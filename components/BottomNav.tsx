"use client";

import { House, GitBranch, Images, List, Newspaper } from "@phosphor-icons/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";

/** Open the mobile sidebar drawer via a window event (dispatched by BottomNav). */
export function openMobileSidebar() {
  window.dispatchEvent(new CustomEvent("giapha:open-mobile-sidebar"));
}

/**
 * BottomNav — mobile-first bottom navigation (4 core actions + Menu drawer).
 * Fixed to the bottom with iOS safe-area padding; hidden on lg+ where the
 * DesktopSidebar takes over.
 */
export default function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations();

  const items = [
    { href: "/dashboard", label: t("nav.dashboard"), icon: House },
    { href: "/dashboard/tree", label: t("nav.tree"), icon: GitBranch },
    { href: "/dashboard/feed", label: t("nav.feed"), icon: Newspaper },
    { href: "/dashboard/gallery", label: t("dashboardWorkflow.headerMenu.gallery"), icon: Images },
  ];

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === "/dashboard" : (pathname?.startsWith(href) ?? false);

  const linkClass = (active: boolean) =>
    active
      ? "flex flex-col items-center gap-0.5 py-2 min-h-[52px] text-[10px] font-medium text-teal-700 dark:text-teal-300 transition-colors"
      : "flex flex-col items-center gap-0.5 py-2 min-h-[52px] text-[10px] font-medium text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors";

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 dark:bg-stone-900/95 backdrop-blur border-t border-stone-200 dark:border-stone-800 pb-[env(safe-area-inset-bottom)] no-export"
      aria-label={t("common.menu")}
      data-testid="bottom-nav"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={linkClass(active)}
            >
              <Icon weight={active ? "fill" : "duotone"} className="size-5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => openMobileSidebar()}
          className="flex flex-col items-center gap-0.5 py-2 min-h-[52px] text-[10px] font-medium text-stone-500 dark:text-stone-400 hover:text-teal-600 transition-colors"
          aria-label={t("common.menu")}
        >
          <List weight="duotone" className="size-5" />
          <span>{t("common.menu")}</span>
        </button>
      </div>
    </nav>
  );
}
