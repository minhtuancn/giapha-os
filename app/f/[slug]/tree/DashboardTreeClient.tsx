"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GitMerge } from "@phosphor-icons/react";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import KinshipFinderModal from "@/components/KinshipFinderModal";
import MemberDetailModal from "@/components/MemberDetailModal";
import { UserProvider } from "@/components/UserProvider";
import ViewToggle from "@/components/ViewToggle";
import { useTranslations } from "next-intl";
import type { Branch, Person, Profile, Relationship } from "@/types";

interface Props {
  slug: string;
  familyName: string;
  familyId: string;
  persons: Person[];
  relationships: Relationship[];
  branches?: Branch[];
  defaultRootId: string | null;
  canEdit: boolean;
  user: { id: string; email?: string } | null;
  profile: Profile | null;
  view: "list" | "tree" | "mindmap" | "bubble";
  urlRootId?: string | null;
  urlAvatar?: string | null;
  urlMemberModalId?: string | null;
}

export default function DashboardTreeClient({
  slug,
  familyName,
  familyId,
  persons,
  relationships,
  branches = [],
  defaultRootId,
  canEdit,
  user,
  profile,
  view,
  urlRootId,
  urlAvatar,
  urlMemberModalId,
}: Props) {
  // Keep the client-side family scope in sync so apiClient calls from this
  // page (add member, add relationship, branch ops) are scoped to this
  // family. current_family_id must be the family UUID (x-family-id header),
  // not the slug.
  useEffect(() => {
    if (typeof window !== "undefined" && familyId) {
      try {
        window.localStorage.setItem("current_family_id", familyId);
      } catch {
        // storage unavailable — non-fatal
      }
    }
  }, [familyId]);

  const [kinshipOpen, setKinshipOpen] = useState(false);
  const tWorkflow = useTranslations("dashboardWorkflow");

  return (
    <UserProvider user={user} profile={profile}>
      <DashboardProvider
        initialRootId={defaultRootId}
        initialView={view}
        urlRootId={urlRootId}
        urlAvatar={urlAvatar}
        urlMemberModalId={urlMemberModalId}
      >
      <main className="min-h-screen bg-stone-50 dark:bg-stone-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Family header with back link */}
          <div className="mb-6">
            <Link
              href={`/f/${slug}/dashboard`}
              className="text-sm text-stone-500 hover:text-amber-600 transition-colors flex items-center gap-1"
            >
              ← {familyName}
            </Link>
            <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100 mt-2">
              Cây gia phả
            </h1>
          </div>
          {/* View switcher + kinship lookup — previously missing on this page */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            <ViewToggle />
            <button
              onClick={() => setKinshipOpen(true)}
              className="flex items-center gap-1.5 px-3.5 h-9 rounded-full text-sm font-medium text-stone-600 dark:text-stone-300 bg-white/80 dark:bg-stone-800/80 border border-stone-200/60 dark:border-stone-700/60 hover:text-teal-700 hover:border-teal-300 shadow-sm backdrop-blur-md transition-all"
              title={tWorkflow("kinshipLookupHint")}
            >
              <GitMerge weight="duotone" className="size-4" />
              <span className="hidden md:inline">{tWorkflow("kinshipLookup")}</span>
            </button>
          </div>
          {/* Tree visualization — default view is supplied via the `view` prop */}
          <DashboardViews
            persons={persons}
            relationships={relationships}
            branches={branches}
            canEdit={canEdit}
          />
        </div>
        </main>
        <KinshipFinderModal
          open={kinshipOpen}
          onClose={() => setKinshipOpen(false)}
          persons={persons}
          relationships={relationships}
        />
        <MemberDetailModal />
      </DashboardProvider>
    </UserProvider>
  );
}
