"use client";

import { useDashboard } from "@/components/DashboardContext";
import DashboardMemberList from "@/components/DashboardMemberList";
import PersonQuickCard from "@/components/tree/PersonQuickCard";
import RootSelector from "@/components/RootSelector";
import { CHILD_TYPES } from "@/lib/kinship/links";
import { withGenerations } from "@/lib/tree/generations";
import { useFullView } from "@/hooks/useFullView";
import { defaultRoot } from "@/lib/tree/layout";
import { Branch, Person, Relationship } from "@/types";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp, CornersIn, CornersOut, GitBranch } from "@phosphor-icons/react";
import dynamic from "next/dynamic";

const FamilyTree = dynamic(() => import("@/components/FamilyTree"));
const MindmapTree = dynamic(() => import("@/components/MindmapTree"));
const FamilyTree3D = dynamic(() => import("@/components/tree3d/FamilyTree3D"));
const BubbleMapTree = dynamic(() => import("@/components/BubbleMapTree"));

interface DashboardViewsProps {
  /** Reload the members after a change; defaults to refreshing server components. */
  onChanged?: () => void;
  persons: Person[];
  relationships: Relationship[];
  branches?: Branch[];
  canEdit?: boolean;
  /** Exporting needs an account; false for visitors of a public tree. */
  canExport?: boolean;
}

export default function DashboardViews({
  onChanged,
  persons: members,
  relationships,
  branches = [],
  canEdit = false,
  canExport = true,
}: DashboardViewsProps) {
  const { view: currentView, rootId, setRootId, branchId, setBranchId, cardId } = useDashboard();
  const t = useTranslations("branchFilter");
  const tTree = useTranslations("tree");
  const tFull = useTranslations("scene3d");
  const { full, toggle, fullClass } = useFullView();
  const persons = useMemo(() => withGenerations(members, relationships), [members, relationships]);

  // Branch scope: null shows every member; picking a branch filters the
  // tree/mindmap/bubble/list to that chi — the same scope is captured by
  // the PNG/PDF export (it renders whatever the active view shows).
  const scoped = useMemo(() => {
    if (!branchId || branches.length === 0) {
      return { persons, relationships };
    }
    const ids = new Set(
      persons.filter((p) => p.branch_id === branchId).map((p) => p.id),
    );
    return {
      persons: persons.filter((p) => p.branch_id === branchId),
      relationships: relationships.filter(
        (r) => ids.has(r.person_a) && ids.has(r.person_b),
      ),
    };
  }, [persons, relationships, branches.length, branchId]);

  const scopedPersons = scoped.persons;
  const scopedRelationships = scoped.relationships;

  // Prepare map and roots for tree views
  const { personsMap, roots, defaultRootId } = useMemo(() => {
    const pMap = new Map<string, Person>();
    scopedPersons.forEach((p) => pMap.set(p.id, p));

    const finalRootId = rootId && pMap.has(rootId) ? rootId : defaultRoot(scopedPersons, scopedRelationships);

    let calculatedRoots: Person[] = [];
    if (finalRootId && pMap.has(finalRootId)) {
      calculatedRoots = [pMap.get(finalRootId)!];
    }

    return {
      personsMap: pMap,
      roots: calculatedRoots,
      defaultRootId: finalRootId,
    };
  }, [scopedPersons, scopedRelationships, rootId]);

  const activeRootId = defaultRootId;
  // A tree can start anywhere: the way back up is one tap.
  const above = scopedRelationships
    .filter((r) => CHILD_TYPES.includes(r.type) && r.person_b === activeRootId)
    .map((r) => personsMap.get(r.person_a))
    .filter((p) => p !== undefined)
    .sort((a, b) => Number(b.gender === "male") - Number(a.gender === "male"))[0];

  const fullButton = (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={full}
      className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-700 hover:border-teal-500 hover:text-teal-800 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
    >
      {full ? <CornersIn weight="bold" className="size-5" aria-hidden="true" /> : <CornersOut weight="bold" className="size-5" aria-hidden="true" />}
      <span className="max-sm:sr-only">{tFull(full ? "leaveFull" : "full")}</span>
    </button>
  );

  return (
    <>
      <main className={`flex flex-1 flex-col overflow-auto ${full ? "bg-stone-50 dark:bg-stone-900" : "bg-stone-50/50 dark:bg-stone-900/50"} ${fullClass}`}>
        {currentView !== "list" && scopedPersons.length > 0 && activeRootId && (
          <div className="sticky top-0 z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 w-full flex flex-wrap items-center sm:justify-between gap-2 bg-stone-50/85 dark:bg-stone-900/85 backdrop-blur border-b border-stone-200/60 dark:border-stone-800/60">
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <RootSelector persons={scopedPersons} currentRootId={activeRootId} />
              {above && (
                <button
                  type="button"
                  onClick={() => setRootId(above.id)}
                  aria-label={tTree("upTo", { name: above.full_name })}
                  title={tTree("upTo", { name: above.full_name })}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-900/40 dark:text-teal-200"
                >
                  <ArrowUp weight="bold" className="size-4" aria-hidden="true" /> {tTree("up")}
                </button>
              )}
            </div>
            <div className="flex w-full items-center gap-2 flex-wrap sm:w-auto sm:justify-center">
              {branches.length > 0 && (
                <label className="flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300">
                  <GitBranch weight="duotone" className="size-3.5 text-teal-600 dark:text-teal-400" />
                  <select
                    value={branchId ?? "all"}
                    onChange={(e) =>
                      setBranchId(e.target.value === "all" ? null : e.target.value)
                    }
                    title={t("title")}
                    className="bg-transparent text-xs font-medium outline-none cursor-pointer"
                  >
                    <option value="all">{t("all")}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {/* The 3D tree has its own, among the tools on the scene. */}
              {currentView !== "3d" && fullButton}
              <div
                id="tree-toolbar-portal"
                className="flex items-center gap-2 flex-wrap justify-center"
              />
            </div>
          </div>
        )}

        {currentView === "list" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full relative z-10">
            <div className="mb-4 flex justify-end">{fullButton}</div>
          <DashboardMemberList onChanged={onChanged} initialPersons={scopedPersons} branches={branches} canEdit={canEdit} relationships={scopedRelationships} />
          </div>
        )}

        {currentView !== "list" && (
        <div className={`relative z-10 w-full ${full ? "min-h-80 flex-1" : "h-[calc(100dvh-25.5rem)] min-h-80 shrink-0 md:h-[calc(100dvh-16.5rem)]"}`}>
          {currentView === "tree" && (
            <FamilyTree
              personsMap={personsMap}
              relationships={scopedRelationships}
              roots={roots}
              branches={branches}
              canExport={canExport}
            />
          )}
          {currentView === "mindmap" && (
            <MindmapTree
              personsMap={personsMap}
              relationships={scopedRelationships}
              roots={roots}
              canExport={canExport}
            />
          )}
          {currentView === "3d" && (
            <FamilyTree3D personsMap={personsMap} relationships={scopedRelationships} roots={roots} />
          )}
          {currentView === "bubble" && (
            <BubbleMapTree personsMap={personsMap} relationships={scopedRelationships} roots={roots} canExport={canExport} />
          )}
        </div>
        )}
      </main>
      {currentView !== "list" && cardId && (
        <PersonQuickCard
          key={cardId}
          personId={cardId}
          persons={persons}
          relationships={relationships}
          canEdit={canEdit}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
