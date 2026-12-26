"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { isNavItemVisible, NAV_SECTIONS } from "@/components/navConfig";
import { useUser } from "@/components/UserProvider";
import BrandLogo from "@/components/BrandLogo";

/**
 * DesktopSidebar — persistent application navigation for lg+ screens.
 * Uses the same NAV_SECTIONS config as the mobile sidebar and account menu
 * so ordering and grouping stay consistent across breakpoints.
 */
export default function DesktopSidebar() {
  const pathname = usePathname();
  const t = useTranslations();
  const viewer = useUser();

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard" || pathname?.startsWith("/dashboard/couples");
    return pathname?.startsWith(href) ?? false;
  };

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 sticky top-0 h-screen overflow-y-auto no-export">
      <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800">
        <BrandLogo variant="dashboard" />
      </div>
      <nav className="flex-1 px-3 py-4 space-y-5" aria-label={t("common.menu")}>
        {NAV_SECTIONS.map((section) => {
          const visible = section.items.filter((item) => isNavItemVisible(item, viewer));
          if (visible.length === 0) return null;
          return (
            <div key={section.labelKey}>
              <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500">
                {t(section.labelKey)}
              </p>
              <div className="space-y-0.5">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                          : "text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-teal-700"
                      }`}
                    >
                      <Icon weight="duotone" className={`size-4 shrink-0 ${active ? "text-teal-600" : "text-stone-400"}`} />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
