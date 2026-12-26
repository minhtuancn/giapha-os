"use client";

import { useDashboard } from "@/components/DashboardContext";
import DashboardMemberList from "@/components/DashboardMemberList";
import RootSelector from "@/components/RootSelector";
import { Branch, Person, Relationship } from "@/types";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { GitBranch } from "@phosphor-icons/react";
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
  persons,
  relationships,
  branches = [],
  canEdit = false,
  canExport = true,
}: DashboardViewsProps) {
  const { view: currentView, rootId, branchId, setBranchId } = useDashboard();
  const t = useTranslations("branchFilter");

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

    const childIds = new Set(
      scopedRelationships
        .filter(
          (r) => r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child",
        )
        .map((r) => r.person_b),
    );

    let finalRootId = rootId;

    // If no rootId is provided, prefer a generation-1 ancestor (the family
    // progenitor), then the oldest root, then any person.
    if (!finalRootId || !pMap.has(finalRootId)) {
      const rootsFallback = scopedPersons.filter((p) => !childIds.has(p.id));
      if (rootsFallback.length > 0) {
        const sortByBirth = (a: Person, b: Person) =>
          (a.birth_year ?? Infinity) - (b.birth_year ?? Infinity);
        const gen1 = rootsFallback.filter((p) => p.generation === 1);
        if (gen1.length > 0) {
          finalRootId = gen1.sort(sortByBirth)[0].id;
        } else {
          finalRootId = [...rootsFallback].sort(sortByBirth)[0].id;
        }
      } else if (scopedPersons.length > 0) {
        finalRootId = scopedPersons[0].id; // ultimate fallback
      }
    }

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

  const activeRootId = rootId || defaultRootId;

  return (
    <>
      <main className="flex-1 overflow-auto bg-stone-50/50 dark:bg-stone-900/50 flex flex-col">
        {currentView !== "list" && scopedPersons.length > 0 && activeRootId && (
          <div className="sticky top-0 z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-2 w-full flex flex-col sm:flex-row flex-wrap items-center sm:justify-between gap-3 bg-stone-50/85 dark:bg-stone-900/85 backdrop-blur border-b border-stone-200/60 dark:border-stone-800/60">
            <RootSelector persons={scopedPersons} currentRootId={activeRootId} />
            <div className="flex items-center gap-2 flex-wrap justify-center">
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
              <div
                id="tree-toolbar-portal"
                className="flex items-center gap-2 flex-wrap justify-center"
              />
            </div>
          </div>
        )}

        {currentView === "list" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full relative z-10">
          <DashboardMemberList onChanged={onChanged} initialPersons={scopedPersons} branches={branches} canEdit={canEdit} relationships={scopedRelationships} />
          </div>
        )}

        {currentView !== "list" && (
        <div className="flex-1 w-full relative z-10 h-[calc(100dvh-11rem)] min-h-[420px]">
          {currentView === "tree" && (
            <FamilyTree
              personsMap={personsMap}
              relationships={scopedRelationships}
              roots={roots}
              branches={branches}
              canEdit={canEdit}
              canExport={canExport}
            />
          )}
          {currentView === "mindmap" && (
            <MindmapTree
              personsMap={personsMap}
              relationships={scopedRelationships}
              roots={roots}
              canEdit={canEdit}
            />
          )}
          {currentView === "3d" && (
            <FamilyTree3D personsMap={personsMap} relationships={scopedRelationships} roots={roots} />
          )}
          {currentView === "bubble" && (
            <BubbleMapTree
              members={scopedPersons.map(p => ({
                id: p.id,
                hoten: p.full_name,
                nam_sinh: p.birth_year ?? undefined,
                nam_mat: p.death_year ?? undefined,
                gioi_tinh: p.gender === 'female' ? 'Nữ' : p.gender === 'male' ? 'Nam' : 'Khác',
                avatar_url: p.avatar_url ?? undefined,
              }))}
              links={scopedRelationships
                .filter(r => r.type === 'biological_child' || r.type === 'adopted_child' || r.type === 'parent_child' || r.type === 'marriage' || r.type === 'spouse')
                .map(r => ({ source: r.person_a, target: r.person_b }))}
            />
          )}
        </div>
        )}
      </main>
    </>
  );
}
