"use client";

import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import { defaultRoot } from "@/lib/tree/layout";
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

  // Everyone without parents starts a tree, but not next to a spouse who already stands in one.
  const roots = useMemo(() => {
    const childIds = new Set(relationships.filter((r) => CHILD_TYPES.includes(r.type)).map((r) => r.person_b));
    const spouses = new Map<string, string[]>();
    for (const { type, person_a, person_b } of relationships) {
      if (!MARRIAGE_TYPES.includes(type)) continue;
      spouses.set(person_a, [...(spouses.get(person_a) ?? []), person_b]);
      spouses.set(person_b, [...(spouses.get(person_b) ?? []), person_a]);
    }
    const first = defaultRoot(persons, relationships);
    const tops = persons.filter((p) => !childIds.has(p.id)).sort((a, b) => Number(b.id === first) - Number(a.id === first));
    const shown = new Set(childIds);
    return tops.filter(({ id }) => {
      if ((spouses.get(id) ?? []).some((spouse) => shown.has(spouse))) return false;
      shown.add(id);
      return true;
    });
  }, [persons, relationships]);

  return (
    <div className="absolute inset-0">
    <FamilyTree
      personsMap={personsMap}
      relationships={relationships}
      roots={roots}
      branches={branches}
    />
    </div>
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
