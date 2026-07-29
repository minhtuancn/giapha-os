"use client";

import { DashboardProvider } from "@/components/DashboardContext";
import { Branch, Person, Relationship } from "@/types";
import dynamic from "next/dynamic";
import { Suspense, useMemo } from "react";
import { useTranslations } from "next-intl";

function TreeLoading() {
  const t = useTranslations("public");
  return (
    <div className="flex items-center justify-center h-64 text-stone-400 dark:text-stone-500">
      {t("treeLoading")}
    </div>
  );
}

const FamilyTree = dynamic(() => import("@/components/FamilyTree"), {
  loading: TreeLoading,
});

interface PublicTreeViewProps {
  persons: Person[];
  relationships: Relationship[];
  branches?: Branch[];
}

function TreeInner({ persons, relationships, branches }: PublicTreeViewProps) {
  const personsMap = useMemo(() => {
    const m = new Map<string, Person>();
    persons.forEach((p) => m.set(p.id, p));
    return m;
  }, [persons]);

  const roots = useMemo(() => {
    const childIds = new Set(
      relationships
        .filter((r) => r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child")
        .map((r) => r.person_b),
    );
    return persons.filter((p) => !childIds.has(p.id));
  }, [persons, relationships]);

  return (
    <FamilyTree
      personsMap={personsMap}
      relationships={relationships}
      roots={roots}
      branches={branches}
      canEdit={false}
    />
  );
}

export default function PublicTreeView({ persons, relationships, branches }: PublicTreeViewProps) {
  return (
    <Suspense>
      <DashboardProvider>
        <TreeInner persons={persons} relationships={relationships} branches={branches} />
      </DashboardProvider>
    </Suspense>
  );
}
