import { getUser } from "@/utils/auth/queries";
import TopNav from "./TopNav";
import React from "react";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <TopNav user={user} />
      <main className="flex-1 flex flex-col relative w-full">
        {children}
      </main>
    </div>
  );
}
