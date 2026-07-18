"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { locales, type Locale } from "@/i18n/routing";

const LOCALE_LABELS: Record<Locale, string> = {
  vi: "Tiếng Việt",
  en: "English",
  zh: "漢字",
};

function getCurrentLocale(): Locale {
  if (typeof document === "undefined") return "vi";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("NEXT_LOCALE="));
  const value = match?.split("=")[1];
  return value && (locales as readonly string[]).includes(value)
    ? (value as Locale)
    : "vi";
}

export default function LanguageSwitcher() {
  const t = useTranslations("common");
  const router = useRouter();
  const [current, setCurrent] = useState<Locale>("vi");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    setCurrent(getCurrentLocale());
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        closeMenu(true);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open]);

  function switchLocale(locale: Locale) {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    // eslint-disable-next-line react-hooks/immutability
    document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; SameSite=Lax${secure}`;
    setCurrent(locale);
    closeMenu();
    router.refresh();
  }

  return (
    <div className="relative" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-stone-300 dark:hover:bg-stone-700"
        aria-label={t("language")}
        aria-controls={menuId}
        aria-expanded={open}
      >
        <Globe className="size-4 shrink-0" aria-hidden="true" />
        <span className="text-xs">{LOCALE_LABELS[current]}</span>
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label={t("language")} className="absolute right-0 z-40 mt-1 w-40 rounded-xl border border-stone-200 bg-white py-1 shadow-lg dark:border-stone-700 dark:bg-stone-800">
          {locales.map((locale) => (
            <button
              key={locale}
              onClick={() => switchLocale(locale)}
              role="menuitemradio"
              aria-checked={locale === current}
              className={`flex min-h-[44px] w-full items-center px-3 py-2 text-sm transition-colors ${
                locale === current
                  ? "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-stone-700 font-semibold"
                  : "text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700"
              }`}
            >
              <span>{LOCALE_LABELS[locale]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
