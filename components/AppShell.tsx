import { getProfile, getUser } from "@/utils/auth/queries";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";
import { UserProvider } from "./UserProvider";
import AppShellInner from "./AppShellInner";
import React from "react";

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  const profile = user ? await getProfile(user.id) : null;

  const family = user ? await getFamilyPermissions() : undefined;

  const activeFamilyId = user ? await getActiveFamilyId() : undefined;

  return (
    <UserProvider user={user} profile={profile} family={family}>
      <AppShellInner user={user} activeFamilyId={activeFamilyId}>{children}</AppShellInner>
    </UserProvider>
  );
}
