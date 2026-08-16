"use client";

import Link from "next/link";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import { UserProvider } from "@/components/UserProvider";
import ViewToggle from "@/components/ViewToggle";
import type { Person, Profile, Relationship } from "@/types";

interface Props {
  slug: string;
  familyName: string;
  persons: Person[];
  relationships: Relationship[];
  defaultRootId: string | null;
  canEdit: boolean;
  user: { id: string; email?: string } | null;
  profile: Profile | null;
  view: "list" | "tree" | "mindmap" | "bubble";
}

export default function DashboardTreeClient({
  slug,
  familyName,
  persons,
  relationships,
  defaultRootId,
  canEdit,
  user,
  profile,
  view,
}: Props) {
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
            canEdit={canEdit}
          />
        </div>
        </main>
      </DashboardProvider>
    </UserProvider>
  );
}
