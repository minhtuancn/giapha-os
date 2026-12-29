"use client";

import { CheckCircle, TreeStructure, UserCircle, X } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { generationsOf } from "@/lib/tree/generations";
import { useDashboard } from "@/components/DashboardContext";
import { relativesOf, type Relative, type Role } from "@/lib/kinship/links";
import { years } from "@/lib/tree/layout";
import type { Person, Relationship } from "@/types";
import AddRelativeForm from "./AddRelativeForm";

interface PersonQuickCardProps {
  personId: string;
  persons: Person[];
  relationships: Relationship[];
  canEdit: boolean;
  onChanged?: () => void;
}

/** Who a person in the tree is, their nearest relatives, and a new relative in two taps. */
export default function PersonQuickCard({ personId, persons, relationships, canEdit, onChanged }: PersonQuickCardProps) {
  const t = useTranslations("personQuick");
  const router = useRouter();
  const { setCardId, setMemberModalId, rootId, setRootId } = useDashboard();
  const [adding, setAdding] = useState<Role | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const cardRef = useRef<HTMLElement>(null);
  const person = persons.find(({ id }) => id === personId);
  const generation = useMemo(() => generationsOf(persons, relationships).get(personId), [persons, relationships, personId]);

  useEffect(() => {
    // Back to the person in the tree when the card closes.
    const before = document.activeElement;
    cardRef.current?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement || before instanceof SVGElement) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (adding) setAdding(null);
      else setCardId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [adding, setCardId]);

  if (!person) return null;
  const { parents, spouses, children } = relativesOf(person.id, persons, relationships);
  const has = (gender: string) => parents.some((parent) => parent.person.gender === gender);
  const roles: Role[] = [
    ...(parents.length < 2 && !has("male") ? (["father"] as const) : []),
    ...(parents.length < 2 && !has("female") ? (["mother"] as const) : []),
    "spouse",
    "child",
  ];
  const facts = [years(person), generation ? t("generation", { number: generation }) : ""].filter(Boolean);
  const groups: [string, Relative[]][] = [
    [t("parents"), parents],
    [t("spouses"), spouses],
    [t("children"), children],
  ];

  return (
    <aside
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-label={person.full_name}
      className="no-export fixed inset-x-0 bottom-0 z-50 max-h-[72dvh] overflow-y-auto rounded-t-2xl border border-stone-200 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl outline-none md:inset-x-auto md:bottom-20 md:right-6 md:w-96 md:rounded-2xl md:pb-4 dark:border-stone-700 dark:bg-stone-800"
    >
      <button
        type="button"
        onClick={() => setCardId(null)}
        aria-label={t("close")}
        className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700"
      >
        <X className="size-5" />
      </button>
      <h2 className="pr-12 font-serif text-xl font-bold text-stone-900 dark:text-stone-50">{person.full_name}</h2>
      <p className="text-base text-stone-600 dark:text-stone-300">
        {facts.join(" · ") || t("noYear")}
        {person.is_deceased && !person.death_year && ` · ${t("deceased")}`}
      </p>

      <p role="status" className={added ? "mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-base font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200" : ""}>
        {added && (
          <>
            <CheckCircle weight="fill" className="size-5 shrink-0" aria-hidden="true" /> {t("added", { name: added })}
          </>
        )}
      </p>

      {adding ? (
        <AddRelativeForm
          key={adding}
          person={person}
          role={adding}
          otherParents={parents.map((relative) => relative.person)}
          spouses={spouses.map((relative) => relative.person)}
          onCancel={() => setAdding(null)}
          onSaved={(name) => {
            setAdding(null);
            setAdded(name);
            (onChanged ?? router.refresh)();
          }}
        />
      ) : (
        <>
          <dl className="mt-3 space-y-2">
            {groups.map(
              ([label, list]) =>
                list.length > 0 && (
                  <div key={label}>
                    <dt className="text-sm font-semibold text-stone-600 dark:text-stone-400">{label}</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {list.map((relative) => (
                        <button
                          key={relative.linkId}
                          type="button"
                          onClick={() => setCardId(relative.person.id)}
                          className="min-h-10 rounded-full border border-stone-300 px-3 text-sm font-medium text-stone-800 hover:border-teal-500 hover:bg-teal-50 dark:border-stone-600 dark:text-stone-100 dark:hover:bg-teal-900/30"
                        >
                          {relative.person.full_name}
                        </button>
                      ))}
                    </dd>
                  </div>
                ),
            )}
          </dl>

          {canEdit && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {roles.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setAdded(null);
                    setAdding(role);
                  }}
                  className="min-h-12 rounded-xl border-2 border-dashed border-teal-400 px-3 text-base font-semibold text-teal-800 hover:bg-teal-50 dark:border-teal-700 dark:text-teal-200 dark:hover:bg-teal-900/30"
                >
                  + {role === "spouse" ? t(person.gender === "female" ? "add.husband" : person.gender === "male" ? "add.wife" : "add.spouse") : t(`add.${role}`)}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-200 pt-3 dark:border-stone-700">
            <button type="button" onClick={() => setMemberModalId(person.id)} className="btn-primary min-h-11 flex-1">
              <UserCircle weight="duotone" className="size-5" aria-hidden="true" /> {t("details")}
            </button>
            {children.length > 0 && person.id !== rootId && (
              <button
                type="button"
                onClick={() => {
                  setRootId(person.id);
                  setCardId(null);
                }}
                className="btn-secondary min-h-11 flex-1"
              >
                <TreeStructure weight="duotone" className="size-5" aria-hidden="true" /> {t("treeFrom")}
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
