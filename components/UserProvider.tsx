"use client";

import { Profile } from "@/types";
import { useJWT } from "@/hooks/useJWT";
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
  const { logout: jwtLogout, hasValidToken, isLoading: jwtLoading } = useJWT();
  const [validatedUser, setValidatedUser] = useState<UserState["user"]>(user ? {
    id: user.id,
    email: user.email,
  } : null);
  const [validatedProfile, setValidatedProfile] = useState<Profile | null>(profile);
  const [isLoading, setIsLoading] = useState(true);

  // Validate JWT and user on mount
  useEffect(() => {
    if (!jwtLoading) {
      if (hasValidToken() && user && profile) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setValidatedUser({
          id: user.id,
          email: user.email,
        });
         
        setValidatedProfile(profile);
      } else if (!hasValidToken()) {
         
        setValidatedUser(null);
         
        setValidatedProfile(null);
      }
       
      setIsLoading(false);
    }
  }, [jwtLoading, hasValidToken, user, profile]);

  const isSuperAdmin = validatedProfile?.role === "super_admin";
  const isAdmin = validatedProfile?.role === "admin" || isSuperAdmin;
  const isEditor = validatedProfile?.role === "editor" || isAdmin;

  const logout = async () => {
    await jwtLogout();
    setValidatedUser(null);
    setValidatedProfile(null);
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
        isLoading,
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
