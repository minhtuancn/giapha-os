"use client";

import { usePathname } from "next/navigation";
import TopNav from "./TopNav";
import DesktopSidebar from "./DesktopSidebar";
import BottomNav from "./BottomNav";
import type { ReactNode } from "react";

export default function AppShellInner({ user, children }: { user: any; children: ReactNode }) {
  const pathname = usePathname();
  // App-shell chrome (sidebar + bottom nav) only for the application dashboard.
  const isDashboard = pathname?.startsWith("/dashboard") ?? false;

  if (!isDashboard) {
    return (
      <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
        <TopNav user={user} />
        <main className="flex-1 flex flex-col relative w-full">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <div className="flex-1 flex">
        <DesktopSidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <TopNav user={user} hideLogoOnDesktop={true} />
          <main className="flex-1 flex flex-col relative w-full pb-20 lg:pb-0">
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
