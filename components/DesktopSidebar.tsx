"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { findActive, visibleSections, visibleTabs } from "@/components/navConfig";
import { useUser } from "@/components/UserProvider";
import BrandLogo from "@/components/BrandLogo";

/** Navigation at the side: icons with short labels on a tablet, full on a desktop. */
export default function DesktopSidebar() {
  const pathname = usePathname();
  const t = useTranslations();
  const viewer = useUser();
  const active = findActive(pathname)?.item;

  return (
    <aside className="no-export sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-stone-200 bg-white md:flex md:w-24 lg:w-64 dark:border-stone-800 dark:bg-stone-900">
      <div className="hidden h-16 items-center border-b border-stone-200 px-5 lg:flex dark:border-stone-800">
        <BrandLogo variant="dashboard" />
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3 lg:px-3" aria-label={t("common.menu")}>
        {visibleSections(viewer).map((section, index) => (
          <div
            key={section.labelKey}
            className={index > 0 ? "mt-2 border-t border-stone-100 pt-2 lg:mt-4 lg:border-0 lg:pt-0 dark:border-stone-800" : ""}
          >
            {index > 0 && (
              <p className="hidden px-3 pb-1.5 text-xs font-semibold text-stone-500 lg:block dark:text-stone-400">
                {t(section.labelKey)}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const current = item === active;
                return (
                  <Link
                    key={item.labelKey}
                    href={visibleTabs(item, viewer)[0].href}
                    aria-current={current ? "page" : undefined}
                    className={`group flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-[11px] font-medium leading-tight transition-colors lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:text-sm ${
                      current
                        ? "bg-teal-600 text-white shadow-sm shadow-teal-900/20 dark:bg-teal-700"
                        : "text-stone-600 hover:bg-teal-50 hover:text-teal-800 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-teal-200"
                    }`}
                  >
                    <Icon
                      weight={current ? "fill" : "duotone"}
                      aria-hidden="true"
                      className={`size-6 shrink-0 transition-transform group-hover:scale-110 lg:size-5 ${current ? "" : "text-teal-700 dark:text-teal-400"}`}
                    />
                    <span className="lg:truncate">{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
