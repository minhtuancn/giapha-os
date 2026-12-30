"use client";

import { usePathname } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import HeaderMenu from "@/components/HeaderMenu";
import GlobalSearch from "@/components/GlobalSearch";
import AdvancedSearch from "@/components/AdvancedSearch";
import DashboardOverflowMenu from "@/components/DashboardOverflowMenu";
import FamilySelector from "@/components/FamilySelector";
import MobileSidebar from "@/components/MobileSidebar";
import NotificationBell from "@/components/NotificationBell";
import AssistantPanel from "@/components/assistant/AssistantPanel";
import { useTranslations } from "next-intl";
import { SignIn, Info, Robot, ShieldCheck } from "@phosphor-icons/react";
import { useUser } from "./UserProvider";
import Link from "next/link";
import { useCallback, useState } from "react";

interface TopNavProps {
  user: any | null; // From server auth
  /** The family the server shows. */
  activeFamilyId?: string;
  /** Hide the brand logo on lg+ (the desktop sidebar shows it). */
  hideLogoOnDesktop?: boolean;
}

function SuperAdminButton({ label }: { label: string }) {
  const { isSuperAdmin } = useUser();
  if (!isSuperAdmin) return null;
  return (
    <Link
      href="/admin"
      title={label}
      aria-label={label}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-amber-600 transition-colors hover:bg-teal-50 dark:text-amber-400 dark:hover:bg-teal-900/20"
    >
      <ShieldCheck weight="duotone" className="size-5" />
    </Link>
  );
}

export default function TopNav({ user, activeFamilyId, hideLogoOnDesktop = false }: TopNavProps) {
  const pathname = usePathname();
  const tAuth = useTranslations("auth");
  const tAssistant = useTranslations("assistant");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const tWorkflow = useTranslations("dashboardWorkflow");
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const closeAiChat = useCallback(() => setAiChatOpen(false), []);

  // Hide TopNav on auth pages completely
  const isAuthPage = ["/login", "/register", "/forgot-password", "/reset-password"].some((p) => pathname?.startsWith(p));
  if (isAuthPage) return null;

  return (
    <header className="sticky top-0 z-40 bg-white/90 dark:bg-stone-900/90 backdrop-blur border-b border-stone-200 dark:border-stone-800 app-header no-export transition-all duration-300">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <div className="min-w-0 flex items-center gap-4">
          {/* BrandLogo renders its own <Link href="/"> — wrapping it in another
              Link here would nest <a> inside <a>, which is invalid HTML and
              breaks hydration (React error #418) on every logged-in page. */}
          <BrandLogo variant={user ? "dashboard" : "public"} className={hideLogoOnDesktop ? "lg:hidden" : undefined} />
          {user && (
            <div className="hidden sm:block">
              <FamilySelector activeFamilyId={activeFamilyId} />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
          {user ? (
            // Logged-in state
            <>
              <div className="hidden min-w-0 items-center gap-1 md:flex lg:gap-2">
                <GlobalSearch />
                <AdvancedSearch />
                <SuperAdminButton label={tWorkflow("headerMenu.superAdmin")} />
              </div>
              <button
                type="button"
                onClick={() => setAiChatOpen(true)}
                aria-label={tAssistant("title")}
                title={tAssistant("title")}
                className="inline-flex size-11 items-center justify-center rounded-xl text-teal-700 transition-colors hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-stone-800"
              >
                <Robot weight="duotone" className="size-6" aria-hidden="true" />
              </button>
              <NotificationBell />
              <MobileSidebar onOpenAiChat={() => setAiChatOpen(true)} />
              <HeaderMenu onOpenAiChat={() => setAiChatOpen(true)} />
            </>
          ) : (
            // Guest state
            <>
              <nav className="hidden items-center gap-1 md:flex" aria-label={tCommon("menu")}>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-stone-600 dark:text-stone-300 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/30 text-sm font-medium transition-all duration-150 dark:hover:text-teal-300"
                >
                  <Info className="size-4 opacity-70" />
                  {tNav("about")}
                </Link>
                <Link
                  href="/login"
                  className="ml-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-all duration-200 shadow-sm hover:shadow-teal-200 hover:-translate-y-0.5"
                >
                  <SignIn className="size-4" />
                  {tAuth("login")}
                </Link>
                <LanguageSwitcher />
              </nav>
              {/* Mobile guest menu */}
              <div className="md:hidden">
                <DashboardOverflowMenu>
                  <Link
                    href="/about"
                    className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
                  >
                    <Info className="size-5 shrink-0 opacity-70" aria-hidden="true" />
                    {tNav("about")}
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-teal-700 transition-colors hover:bg-stone-100 dark:hover:bg-stone-700 dark:text-teal-300"
                  >
                    <SignIn className="size-5 shrink-0" aria-hidden="true" />
                    {tAuth("login")}
                  </Link>
                  <div className="px-3 py-1">
                    <LanguageSwitcher />
                  </div>
                </DashboardOverflowMenu>
              </div>
            </>
          )}
        </div>
      </div>
      <AssistantPanel key={activeFamilyId} open={aiChatOpen} onClose={closeAiChat} />
    </header>
  );
}