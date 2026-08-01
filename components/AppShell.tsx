import { getProfile, getUser } from "@/utils/auth/queries";
import { UserProvider } from "./UserProvider";
import TopNav from "./TopNav";
import React from "react";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  return (
    <div className="min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      {user ? (
        <UserProvider user={user} profile={profile}>
          <TopNav user={user} />
        </UserProvider>
      ) : (
        <TopNav user={null} />
      )}
      <main className="flex-1 flex flex-col relative w-full">
        {children}
      </main>
    </div>
  );
}
