"use client";

import { createContext, useContext, useState } from "react";
import { ViewMode } from "./ViewToggle";

interface DashboardState {
  memberModalId: string | null;
  setMemberModalId: (id: string | null) => void;
  /** The person whose short card is open in a tree. */
  cardId: string | null;
  setCardId: (id: string | null) => void;
  /** What a tap on a person in a tree does: the short card where there is one, else the details. */
  openPerson: (id: string) => void;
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
  initialBranchId,
  initialView,
  urlRootId,
  urlAvatar,
  urlMemberModalId,
  personCard = false,
}: {
  children: React.ReactNode;
  initialRootId?: string | null;
  initialBranchId?: string | null;
  initialView?: ViewMode;
  urlRootId?: string | null;
  urlAvatar?: string | null;
  urlMemberModalId?: string | null;
  /** Trees open the short card of a person first. */
  personCard?: boolean;
}) {
  const [cardId, setCardId] = useState<string | null>(null);
  const [memberModalId, setMemberModalId] = useState<string | null>(urlMemberModalId ?? null);
  const [showCreateMember, setShowCreateMember] = useState(false);
  const [showAvatar, setShowAvatar] = useState<boolean>(urlAvatar !== "hide");
  const [verticalName, setVerticalName] = useState<boolean>(false);
  const [view, setViewState] = useState<ViewMode>(initialView ?? "list");
  // The URL is read on the server and only sets the first state; changes below
  // write to it without going through the router.
  // Initialize rootId from urlRootId if provided, otherwise from initialRootId prop
  const [rootId, setRootIdState] = useState<string | null>(urlRootId ?? initialRootId ?? null);
  const [branchId, setBranchId] = useState<string | null>(initialBranchId ?? null);

  // The members, and with them the first root, can arrive after the first
  // render. A root from the URL or picked by the user is never replaced.
  if (initialRootId && !rootId && !urlRootId) setRootIdState(initialRootId);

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
    setCardId(null);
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
        cardId,
        setCardId,
        openPerson: personCard ? setCardId : updateModalId,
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
      cardId: null,
      setCardId: () => {},
      openPerson: () => {},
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
