"use client";

import { usePathname } from "next/navigation";
import TopNav from "./TopNav";
import DesktopSidebar from "./DesktopSidebar";
import BottomNav from "./BottomNav";
import SectionTabs from "./SectionTabs";
import { useLayoutEffect, type ReactNode } from "react";
import { selectFamily } from "@/utils/family/selection";
import AssistantPanel from "./assistant/AssistantPanel";

interface AppShellInnerProps {
  user: any;
  activeFamilyId?: string;
  children: ReactNode;
}

export default function AppShellInner({ user, activeFamilyId, children }: AppShellInnerProps) {
  const pathname = usePathname();
  // API calls name the family this page shows. A layout effect runs before the
  // effects of the page, so even its first request does.
  useLayoutEffect(() => {
    if (activeFamilyId) selectFamily(activeFamilyId);
  }, [activeFamilyId]);

  // Sidebar and bottom navigation for the application, including a family's own pages.
  const isDashboard = /^\/(dashboard|f)(\/|$)/.test(pathname ?? "");
  // Beside both layouts, in the same place, so that moving between them keeps the talk.
  const isAuthPage = ["/login", "/register", "/forgot-password", "/reset-password"].some((path) => pathname?.startsWith(path));
  const assistant = user && !isAuthPage ? <AssistantPanel key={activeFamilyId} familyId={activeFamilyId} /> : null;

  if (!isDashboard) {
    return (
      <>
      <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
        <TopNav user={user} activeFamilyId={activeFamilyId} />
        <main className="flex-1 flex flex-col relative w-full [&>*]:w-full">{children}</main>
      </div>
      {assistant}
      </>
    );
  }

  return (
    <>
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <div className="flex-1 flex">
        <DesktopSidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <TopNav user={user} activeFamilyId={activeFamilyId} hideLogoOnDesktop={true} />
          {/* Room for the bottom bar, and for the assistant bubble above it, so the end of a page can scroll clear of both. */}
          <main className="relative flex w-full min-h-0 flex-1 flex-col pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-0">
            <SectionTabs />
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
    {assistant}
    </>
  );
}
