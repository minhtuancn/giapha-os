import { getProfile, getUser } from "@/utils/auth/queries";
import { UserProvider } from "./UserProvider";
import AppShellInner from "./AppShellInner";
import React from "react";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  return (
    <UserProvider user={user} profile={profile}>
      <AppShellInner user={user}>{children}</AppShellInner>
    </UserProvider>
  );
}
