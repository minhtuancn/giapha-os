"use client";

import { useSearchParams } from "next/navigation";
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

export function DashboardProvider({ children, initialRootId, initialView }: { children: React.ReactNode; initialRootId?: string | null; initialView?: ViewMode }) {
  const searchParams = useSearchParams();
  const [memberModalId, setMemberModalId] = useState<string | null>(null);
  const [showCreateMember, setShowCreateMember] = useState(false);
  const [showAvatar, setShowAvatar] = useState<boolean>(true);
  const [verticalName, setVerticalName] = useState<boolean>(false);
  const [view, setViewState] = useState<ViewMode>(initialView ?? "list");
  // Initialize rootId directly from the initialRootId prop so a deferred
  // initialRootId (set after members finish fetching) is picked up on mount.
  const [rootId, setRootIdState] = useState<string | null>(initialRootId ?? null);
  const [branchId, setBranchId] = useState<string | null>(null);

  // Initialize URL params (avatar, view, memberModalId) once on mount.
  // rootId sync is handled by the dedicated effect below.
  useEffect(() => {
    const avatarParam = searchParams.get("avatar");
    setShowAvatar(avatarParam !== "hide");

    const viewParam = searchParams.get("view") as ViewMode;
    if (viewParam) setViewState(viewParam);
    else if (initialView) setViewState(initialView);

    // URL rootId takes priority over initialRootId when present
    const rootIdParam = searchParams.get("rootId");
    if (rootIdParam) {
      setRootIdState(rootIdParam);
    }

    // We intentionally ignore memberModalId in the Next.js router loop
    // to avoid Next.js triggering re-renders on push.
    // If the URL has it on first load, we grab it from window.location instead
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const modalId = sp.get("memberModalId");
      if (modalId && !memberModalId) {
        setMemberModalId(modalId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync rootId from initialRootId when it changes (e.g. members fetch completes).
  // Only set if we don't already have a rootId, so we never override the user's
  // RootSelector choice.
  useEffect(() => {
    if (initialRootId && !rootId) {
      setRootIdState(initialRootId);
    }
  }, [initialRootId, rootId]);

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
