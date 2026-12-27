"use client";

import { usePathname } from "next/navigation";
import TopNav from "./TopNav";
import DesktopSidebar from "./DesktopSidebar";
import BottomNav from "./BottomNav";
import SectionTabs from "./SectionTabs";
import { useLayoutEffect, type ReactNode } from "react";
import { selectFamily } from "@/utils/family/selection";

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

  if (!isDashboard) {
    return (
      <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
        <TopNav user={user} activeFamilyId={activeFamilyId} />
        <main className="flex-1 flex flex-col relative w-full [&>*]:w-full">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <div className="flex-1 flex">
        <DesktopSidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <TopNav user={user} activeFamilyId={activeFamilyId} hideLogoOnDesktop={true} />
          <main className="relative flex w-full min-h-0 flex-1 flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
            <SectionTabs />
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
