"use client";

import Link from "next/link";
import { useEffect } from "react";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import { UserProvider } from "@/components/UserProvider";
import ViewToggle from "@/components/ViewToggle";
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

  return (
    <UserProvider user={user} profile={profile}>
      <DashboardProvider initialRootId={defaultRootId} initialView={view}>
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
          {/* View switcher — previously missing on this page, locking users to one view */}
          <ViewToggle />
          {/* Tree visualization — default view is supplied via the `view` prop */}
          <DashboardViews
            persons={persons}
            relationships={relationships}
            branches={branches}
            canEdit={canEdit}
          />
        </div>
        </main>
      </DashboardProvider>
    </UserProvider>
  );
}
