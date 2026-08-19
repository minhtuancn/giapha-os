"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { ViewMode } from "./ViewToggle";

interface DashboardState {
  memberModalId: string | null;
  setMemberModalId: (id: string | null) => void;
  showCreateMember: boolean;
  setShowCreateMember: (show: boolean) => void;
  showAvatar: boolean;
  setShowAvatar: (show: boolean) => void;
  verticalName: boolean;
  setVerticalName: (val: boolean) => void;
  view: ViewMode;
  setView: (view: ViewMode) => void;
  rootId: string | null;
  setRootId: (id: string | null) => void;
  branchId: string | null;
  setBranchId: (id: string | null) => void;
}

export const DashboardContext = createContext<DashboardState | undefined>(
  undefined,
);

export function DashboardProvider({
  children,
  initialRootId,
  initialView,
  urlRootId,
  urlAvatar,
  urlMemberModalId,
}: {
  children: React.ReactNode;
  initialRootId?: string | null;
  initialView?: ViewMode;
  urlRootId?: string | null;
  urlAvatar?: string | null;
  urlMemberModalId?: string | null;
}) {
  const [memberModalId, setMemberModalId] = useState<string | null>(null);
  const [showCreateMember, setShowCreateMember] = useState(false);
  const [showAvatar, setShowAvatar] = useState<boolean>(true);
  const [verticalName, setVerticalName] = useState<boolean>(false);
  const [view, setViewState] = useState<ViewMode>(initialView ?? "list");
  // Initialize rootId from urlRootId if provided, otherwise from initialRootId prop
  const [rootId, setRootIdState] = useState<string | null>(urlRootId ?? initialRootId ?? null);
  const [branchId, setBranchId] = useState<string | null>(null);

  // Initialize URL params (avatar, view, memberModalId) once on mount.
  // rootId is already initialized from props (urlRootId takes priority over initialRootId).
  useEffect(() => {
    // Use props passed from server (no useSearchParams to avoid hydration mismatch)
    if (urlAvatar) {
      setShowAvatar(urlAvatar !== "hide");
    }

    // We intentionally ignore memberModalId in the Next.js router loop
    // to avoid Next.js triggering re-renders on push.
    // If the URL has it on first load, we use the prop from server.
    if (urlMemberModalId && !memberModalId) {
      setMemberModalId(urlMemberModalId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlAvatar, urlMemberModalId]);

  // Sync rootId from initialRootId when it changes (e.g. members fetch completes).
  // Only set if we don't already have a rootId (from URL), so we never override the user's
  // RootSelector choice.
  useEffect(() => {
    if (initialRootId && !rootId && !urlRootId) {
      setRootIdState(initialRootId);
    }
  }, [initialRootId, rootId, urlRootId]);

  // Sync to URL silently
  const updateModalId = (id: string | null) => {
    setMemberModalId(id);
    if (typeof window !== "undefined") {
      const newUrl = new URL(window.location.href);
      if (id) {
        newUrl.searchParams.set("memberModalId", id);
      } else {
        newUrl.searchParams.delete("memberModalId");
      }
      window.history.replaceState(null, "", newUrl.toString());
    }
  };

  const updateAvatar = (show: boolean) => {
    setShowAvatar(show);
    if (typeof window !== "undefined") {
      const newUrl = new URL(window.location.href);
      if (!show) {
        newUrl.searchParams.set("avatar", "hide");
      } else {
        newUrl.searchParams.delete("avatar");
      }
      window.history.replaceState(null, "", newUrl.toString());
    }
  };

  const setView = (v: ViewMode) => {
    setViewState(v);
    if (typeof window !== "undefined") {
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.set("view", v);
      window.history.replaceState(null, "", newUrl.toString());
    }
  };

  const setRootId = (id: string | null) => {
    setRootIdState(id);
    if (typeof window !== "undefined") {
      const newUrl = new URL(window.location.href);
      if (id) {
        newUrl.searchParams.set("rootId", id);
      } else {
        newUrl.searchParams.delete("rootId");
      }
      window.history.replaceState(null, "", newUrl.toString());
    }
  };

  return (
    <DashboardContext.Provider
      value={{
        memberModalId,
        setMemberModalId: updateModalId,
        showCreateMember,
        setShowCreateMember,
        showAvatar,
        setShowAvatar: updateAvatar,
        verticalName,
        setVerticalName,
        view,
        setView,
        rootId,
        setRootId,
        branchId,
        setBranchId,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardState {
  const context = useContext(DashboardContext);
  // Return a safe no-op fallback when used outside DashboardProvider
  // (e.g., on the /dashboard/members/[id] standalone page)
  if (context === undefined) {
    return {
      memberModalId: null,
      setMemberModalId: () => {},
      showCreateMember: false,
      setShowCreateMember: () => {},
      showAvatar: true,
      setShowAvatar: () => {},
      verticalName: false,
      setVerticalName: () => {},
      view: "list",
      setView: () => {},
      rootId: null,
      setRootId: () => {},
      branchId: null,
      setBranchId: () => {},
    };
  }
  return context;
}
