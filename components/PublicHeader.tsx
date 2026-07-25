"use client";

import { useState, useEffect, useId, useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import BrandLogo from "@/components/BrandLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { List, X, SignIn, Info, UsersThree } from "@phosphor-icons/react";
import { useJWT } from "@/hooks/useJWT";

interface PublicHeaderProps {
  siteName: string;
}

export default function PublicHeader({ siteName }: PublicHeaderProps) {
  const tNav = useTranslations("nav");
  const tAuth = useTranslations("auth");
  const { hasValidToken } = useJWT();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const mobileNavId = useId();

  useEffect(() => {
    setIsLoggedIn(hasValidToken());
  }, [hasValidToken]);

  const closeMenu = (restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menuOpen) {
        event.preventDefault();
        closeMenu(true);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        closeMenu(true);
      }
    };
    document.addEventListener("keydown", handleEscape);
    document.addEventListener("mousedown", handleClickOutside);
    mobileNavRef.current?.querySelector<HTMLElement>("button, a[href]")?.focus();
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  const handleMobileNavKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return;

    const focusable = Array.from(
      mobileNavRef.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? [],
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const navLinks = isLoggedIn
    ? [
        { href: "/families", label: tNav("families") || "Gia phả", icon: UsersThree },
        { href: "/login", label: tAuth("logout") || "Đăng xuất", icon: SignIn },
      ]
    : [
        { href: "/about", label: tNav("about"), icon: Info },
        { href: "/login", label: tAuth("login"), icon: SignIn, primary: true },
      ];

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-700/80 shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <BrandLogo
          variant="public"
          siteName={siteName}
          onClick={() => setMenuOpen(false)}
        />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Menu">
          {navLinks.map(({ href, label, icon: Icon, primary }) =>
            primary ? (
              <Link weight="duotone"
                key={href}
                href={href}
                className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-all duration-200 shadow-sm hover:shadow-teal-200 hover:-translate-y-0.5"
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ) : (
              <Link weight="duotone"
                key={href}
                href={href}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/30 text-sm font-medium transition-all duration-150"
              >
                <Icon className="size-4 opacity-70" />
                {label}
              </Link>
            )
          )}
          <LanguageSwitcher />
        </nav>

        {/* Mobile hamburger */}
        <button
          ref={triggerRef}
          type="button"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-stone-300 dark:hover:bg-stone-800 md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Menu"
          aria-controls={mobileNavId}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="size-5" aria-hidden="true" /> : <List weight="duotone" className="size-5" aria-hidden="true" />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <nav ref={mobileNavRef} id={mobileNavId} aria-label="Menu" onKeyDown={handleMobileNavKeyDown} className="space-y-1 border-b border-stone-200 bg-white px-4 pb-4 shadow-lg dark:border-stone-700 dark:bg-stone-800 md:hidden">
          <div className="border-b border-stone-100 pb-1 dark:border-stone-700">
            <LanguageSwitcher />
          </div>
          {navLinks.map(({ href, label, icon: Icon, primary }) => (
            <Link weight="duotone"
              key={href}
              href={href}
              onClick={() => closeMenu()}
              className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                primary
                  ? "bg-teal-600 text-white hover:bg-teal-700"
                  : "text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-700 hover:text-teal-700"
              }`}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
