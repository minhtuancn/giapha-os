"use client";

import type { ViewMode } from "@/components/ViewToggle";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GitMerge } from "@phosphor-icons/react";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import KinshipFinderModal from "@/components/KinshipFinderModal";
import MemberDetailModal from "@/components/MemberDetailModal";
import { selectFamily } from "@/utils/family/selection";
import ViewToggle from "@/components/ViewToggle";
import { useTranslations } from "next-intl";
import type { Branch, Person, Relationship } from "@/types";
import type { KinshipTermsMap } from "@/utils/kinshipHelpers";

interface Props {
  slug: string;
  familyName: string;
  familyId: string;
  persons: Person[];
  relationships: Relationship[];
  branches?: Branch[];
  defaultRootId: string | null;
  defaultBranchId: string | null;
  canEdit: boolean;
  terms: KinshipTermsMap;
  view: ViewMode;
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
  defaultBranchId,
  canEdit,
  terms,
  view,
  urlRootId,
  urlAvatar,
  urlMemberModalId,
}: Props) {
  const t = useTranslations("treeIndex");
  // Keep the client-side family scope in sync so apiClient calls from this
  // page (add member, add relationship, branch ops) are scoped to this
  // family. current_family_id must be the family UUID (x-family-id header),
  // not the slug.
  useEffect(() => {
    if (familyId) selectFamily(familyId);
  }, [familyId]);

  const [kinshipOpen, setKinshipOpen] = useState(false);
  const tWorkflow = useTranslations("dashboardWorkflow");

  return (
    <>
      <DashboardProvider
        initialRootId={defaultRootId}
        initialBranchId={defaultBranchId}
        initialView={view}
        urlRootId={urlRootId}
        urlAvatar={urlAvatar}
        urlMemberModalId={urlMemberModalId}
        personCard
      >
      <main className="min-h-screen bg-stone-50 dark:bg-stone-900">
        <div className="mx-auto max-w-7xl px-2 py-3 sm:px-6 lg:px-8">
          <div className="no-export mb-2 flex items-center justify-between gap-3 px-2 sm:px-0 print:hidden">
            <div className="min-w-0">
              <h1 className="title">{t("title")}</h1>
              <Link
                href={`/f/${slug}/dashboard`}
                className="block truncate text-base text-stone-600 hover:text-teal-700 hover:underline dark:text-stone-300 dark:hover:text-teal-300"
              >
                {familyName}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setKinshipOpen(true)}
              title={tWorkflow("kinshipLookupHint")}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:border-teal-400 hover:text-teal-700 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200"
            >
              <GitMerge weight="duotone" className="size-5" aria-hidden="true" />
              {tWorkflow("kinshipLookup")}
            </button>
          </div>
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
        <KinshipFinderModal
          open={kinshipOpen}
          onClose={() => setKinshipOpen(false)}
          persons={persons}
          relationships={relationships}
          terms={terms}
        />
        <MemberDetailModal />
      </DashboardProvider>
    </>
  );
}
