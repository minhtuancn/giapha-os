"use client";

import { Profile } from "@/types";
import { useJWT } from "@/hooks/useJWT";
import { apiClient } from "@/utils/api/client";
import { createContext, useContext, ReactNode, useEffect, useState } from "react";

export interface FamilyPermissions {
  canView: boolean;
  canEdit: boolean;
  isAdmin: boolean;
}

const NO_FAMILY: FamilyPermissions = { canView: false, canEdit: false, isAdmin: false };

interface UserState {
  user: {
    id: string;
    email?: string;
  } | null;
  profile: Profile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isEditor: boolean;
  /** Rights in the family being viewed; the flags above are platform roles. */
  family: FamilyPermissions;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const UserContext = createContext<UserState | undefined>(undefined);

export function UserProvider({
  children,
  user,
  profile,
  family = NO_FAMILY,
}: {
  children: ReactNode;
  user: any; // Accept user shape from server auth bootstrap
  profile: Profile | null;
  family?: FamilyPermissions;
}) {
  const { logout: jwtLogout, hasSession, isLoading: jwtLoading } = useJWT();
  const [loggedOut, setLoggedOut] = useState(false);

  // The server checked the session; the browser must also hold its token.
  const signedIn = !loggedOut && (jwtLoading || hasSession());
  const validatedUser: UserState["user"] = signedIn && user ? { id: user.id, email: user.email } : null;
  const validatedProfile = signedIn ? profile : null;

  // Server pages read the token from a cookie, so keep it fresh while the app is open.
  useEffect(() => {
    if (!signedIn) return;
    const timer = setInterval(() => void apiClient.getValidToken(), 30_000);
    return () => clearInterval(timer);
  }, [signedIn]);

  const isSuperAdmin = validatedProfile?.role === "super_admin";
  const isAdmin = validatedProfile?.role === "admin" || isSuperAdmin;
  const isEditor = validatedProfile?.role === "editor" || isAdmin;

  const logout = async () => {
    await jwtLogout();
    setLoggedOut(true);
  };

  return (
    <UserContext.Provider 
      value={{ 
        user: validatedUser, 
        profile: validatedProfile, 
        isAdmin,
        isSuperAdmin,
        isEditor,
        family: validatedUser ? family : NO_FAMILY,
        logout,
        isLoading: jwtLoading,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
