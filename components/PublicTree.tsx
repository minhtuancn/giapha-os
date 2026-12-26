"use client";

import { DashboardProvider, useDashboard } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import type { Branch, Person, Relationship } from "@/types";
import { formatAgeCard } from "@/utils/ageHelpers";
import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

interface PublicTreeProps {
  persons: Person[];
  relationships: Relationship[];
  branches: Branch[];
}

/** What a visitor may know about the person they picked in the tree. */
function PublicPersonCard({ persons }: { persons: Person[] }) {
  const t = useTranslations("publicTree");
  const tAge = useTranslations("age");
  const { memberModalId, setMemberModalId } = useDashboard();
  const person = persons.find((p) => p.id === memberModalId);
  if (!person) return null;

  return (
    <aside
      role="status"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm rounded-2xl border border-stone-200 bg-white p-4 shadow-xl dark:border-stone-700 dark:bg-stone-800"
    >
      <button
        type="button"
        onClick={() => setMemberModalId(null)}
        aria-label={t("close")}
        className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-700 dark:text-stone-400"
      >
        <X className="size-4" />
      </button>
      <p className="pr-10 font-serif text-lg font-bold text-stone-900 dark:text-stone-100">{person.full_name}</p>
      <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{formatAgeCard(person, tAge)}</p>
      {person.generation != null && (
        <p className="text-sm text-stone-600 dark:text-stone-300">
          {t("generation", { generation: person.generation })}
        </p>
      )}
    </aside>
  );
}

export default function PublicTree({ persons, relationships, branches }: PublicTreeProps) {
  return (
    <DashboardProvider initialView="tree">
      <DashboardViews persons={persons} relationships={relationships} branches={branches} canExport={false} />
      <PublicPersonCard persons={persons} />
    </DashboardProvider>
  );
}
