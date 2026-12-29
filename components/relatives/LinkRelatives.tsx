"use client";

import { ArrowRight, CaretLeft, CheckCircle, MagnifyingGlass, TreeStructure } from "@phosphor-icons/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import RelativePicker, { FIELD, Years } from "@/components/relatives/RelativePicker";
import {
  candidates,
  missingLinks,
  plainText,
  relativesOf,
  type Link as FamilyLink,
  type LinkPerson,
  type Relative,
  type Role,
} from "@/lib/kinship/links";
import { apiClient } from "@/utils/api/client";

type Filter = "alone" | "withoutParents" | "all";
const PAGE = 60;

/** Choose a person, then their father, mother, spouses and children; every choice is saved at once. */
export default function LinkRelatives({
  persons: initialPersons,
  initialLinks,
  initialPersonId,
}: {
  persons: LinkPerson[];
  initialLinks: FamilyLink[];
  initialPersonId?: string;
}) {
  const t = useTranslations("linkRelatives");
  const [persons, setPersons] = useState(initialPersons);
  const [links, setLinks] = useState(initialLinks);
  const [selectedId, setSelectedId] = useState(initialPersonId);
  const [filter, setFilter] = useState<Filter>(() => (missingLinks(persons, initialLinks).alone.length > 0 ? "alone" : "all"));
  const [term, setTerm] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [picking, setPicking] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [removing, setRemoving] = useState<Relative | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  const missing = useMemo(() => missingLinks(persons, links), [persons, links]);
  const lists: Record<Filter, LinkPerson[]> = { ...missing, all: persons };
  const query = plainText(term);
  const listed = lists[filter].filter((p) => plainText(p.full_name).includes(query));
  const selected = persons.find(({ id }) => id === selectedId);
  const relatives = selected ? relativesOf(selected.id, persons, links) : null;
  const next = missing.alone.find(({ id }) => id !== selectedId);
  const done = persons.length - missing.alone.length;

  const open = (id: string | undefined) => {
    setSelectedId(id);
    setPicking(null);
    setMessage(null);
    requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  };

  /** Saves links one after the other and keeps those that were saved if one fails. */
  const save = async (wanted: { type: string; person_a: string; person_b: string; marriage_order?: number }[]) => {
    setBusy(true);
    setMessage(null);
    let failed: string | null = null;
    for (const link of wanted) {
      const res = await apiClient.post("/api/v1/relationships", link);
      if (res.error) {
        failed = res.error.code === "CIRCULAR_RELATIONSHIP" ? t("errorLoop") : res.error.code === "CONFLICT" ? t("errorExists") : t("errorSave");
        break;
      }
      const saved = (res.data as { relationship: FamilyLink }).relationship;
      setLinks((all) => [...all, saved]);
    }
    setBusy(false);
    setPicking(null);
    setMessage(failed ? { ok: false, text: failed } : { ok: true, text: t("saved") });
  };

  const link = (person: LinkPerson, role: Role, chosen: string[], coParentId?: string) => {
    if (role === "spouse") {
      const taken = relativesOf(person.id, persons, links).spouses.length;
      return save([{ type: "marriage", person_a: person.id, person_b: chosen[0], marriage_order: taken + 1 }]);
    }
    if (role === "child") {
      return save(
        chosen.flatMap((child) => {
          const wanted = [{ type: "biological_child", person_a: person.id, person_b: child }];
          // One parent already there and this person make two.
          const complete = relativesOf(child, persons, links).parents.length > 0;
          if (coParentId && !complete) wanted.push({ type: "biological_child", person_a: coParentId, person_b: child });
          return wanted;
        }),
      );
    }
    return save([{ type: "biological_child", person_a: chosen[0], person_b: person.id }]);
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    const res = await apiClient.delete(`/api/v1/relationships?id=${encodeURIComponent(removing.linkId)}`);
    if (!res.error) setLinks((all) => all.filter(({ id }) => id !== removing.linkId));
    setMessage(res.error ? { ok: false, text: t("errorSave") } : { ok: true, text: t("removed") });
    setBusy(false);
    setRemoving(null);
  };

  const parent = (gender: string) => relatives?.parents.filter((p) => p.person.gender === gender) ?? [];
  const otherParents = relatives?.parents.filter((p) => p.person.gender !== "male" && p.person.gender !== "female") ?? [];
  const full = (relatives?.parents.length ?? 0) >= 2;
  const groups: { role: Role; list: Relative[]; canAdd: boolean }[] = relatives
    ? [
        { role: "father", list: [...parent("male"), ...otherParents], canAdd: !full && parent("male").length === 0 },
        { role: "mother", list: parent("female"), canAdd: !full && parent("female").length === 0 },
        { role: "spouse", list: relatives.spouses, canAdd: true },
        { role: "child", list: relatives.children, canAdd: true },
      ]
    : [];

  return (
    <div className="mt-5 space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-base">
          <p className="font-semibold text-stone-800 dark:text-stone-100">{t("progress", { done, total: persons.length })}</p>
          {done > 0 && (
            <Link href="/dashboard/tree" className="inline-flex min-h-11 items-center gap-2 font-semibold text-teal-700 hover:underline dark:text-teal-300">
              <TreeStructure weight="duotone" className="size-5" /> {t("viewTree")}
            </Link>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={t("title")}
          aria-valuemin={0}
          aria-valuemax={persons.length}
          aria-valuenow={done}
          className="mt-1 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
        >
          <div className="h-full rounded-full bg-teal-600" style={{ width: `${persons.length ? (done / persons.length) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[22rem_1fr]">
        <section aria-label={t("listLabel")} className={`${selected ? "hidden lg:block" : ""} rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-800`}>
          <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
            {(["alone", "withoutParents", "all"] as const).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={filter === name}
                onClick={() => {
                  setFilter(name);
                  setShown(PAGE);
                }}
                className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                  filter === name
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700"
                }`}
              >
                {t(`filter.${name}`, { count: lists[name].length })}
              </button>
            ))}
          </div>
          <div className="relative mt-3">
            <MagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-stone-500" aria-hidden="true" />
            <input
              type="search"
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                setShown(PAGE);
              }}
              aria-label={t("search")}
              placeholder={t("search")}
              className={`${FIELD} pl-11`}
            />
          </div>
          {listed.length === 0 ? (
            <p className="py-6 text-center text-base text-stone-600 dark:text-stone-300">
              {query === "" && filter !== "all" ? t("allLinked") : t("nobodyFound")}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100 lg:max-h-[60vh] lg:overflow-y-auto dark:divide-stone-700">
              {listed.slice(0, shown).map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => open(person.id)}
                    aria-current={person.id === selectedId ? "true" : undefined}
                    className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-teal-50 dark:hover:bg-teal-900/30 ${person.id === selectedId ? "bg-teal-50 dark:bg-teal-900/30" : ""}`}
                  >
                    <span className="text-base font-semibold text-stone-800 dark:text-stone-100">{person.full_name}</span>
                    <Years person={person} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {listed.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="btn-secondary mt-3 min-h-11 w-full">
              {t("showMore", { count: listed.length - shown })}
            </button>
          )}
        </section>

        <section
          ref={panelRef}
          tabIndex={-1}
          aria-label={selected?.full_name ?? t("choosePerson")}
          className={`${selected ? "" : "hidden lg:block"} rounded-2xl border border-stone-200 bg-white p-4 outline-none sm:p-6 dark:border-stone-700 dark:bg-stone-800`}
        >
          {!selected ? (
            <p className="py-12 text-center text-base text-stone-600 dark:text-stone-300">{t("choosePerson")}</p>
          ) : (
            <>
              <button type="button" onClick={() => open(undefined)} className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 px-2 text-base font-semibold text-teal-700 lg:hidden dark:text-teal-300">
                <CaretLeft className="size-5" aria-hidden="true" /> {t("back")}
              </button>
              <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{selected.full_name}</h2>
              <Years person={selected} />

              <p
                role="status"
                className={message
                  ? `mt-3 flex items-center gap-2 rounded-xl px-4 py-3 text-base font-medium ${message.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200" : "bg-rose-50 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200"}`
                  : ""}
              >
                {message?.ok && <CheckCircle weight="fill" className="size-5 shrink-0" aria-hidden="true" />}
                {message?.text}
              </p>

              <div className="mt-4 space-y-5">
                {groups.map(({ role, list, canAdd }) => (
                  <div key={role} role="group" aria-labelledby={`role-${role}`}>
                    <h3 id={`role-${role}`} className="text-base font-bold text-stone-700 dark:text-stone-200">{t(`role.${role}`)}</h3>
                    {list.length > 0 && (
                      <ul className="mt-2 space-y-2">
                        {list.map((relative) => (
                          <li key={relative.linkId} className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 pl-4 dark:border-teal-800 dark:bg-teal-900/30">
                            <button type="button" onClick={() => open(relative.person.id)} className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2 text-left">
                              <span className="text-base font-semibold text-stone-800 underline-offset-2 hover:underline dark:text-stone-100">{relative.person.full_name}</span>
                              <Years person={relative.person} />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setRemoving(relative)}
                              aria-label={t("removeName", { name: relative.person.full_name })}
                              className="min-h-12 shrink-0 px-4 text-sm font-semibold text-rose-700 hover:underline dark:text-rose-300"
                            >
                              {t("remove")}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {picking === role ? (
                      <RelativePicker
                        key={`${selected.id}-${role}`}
                        role={role}
                        options={candidates(role, selected, persons, links)}
                        spouses={role === "child" ? relatives!.spouses.map((s) => s.person) : []}
                        busy={busy}
                        onCancel={() => setPicking(null)}
                        onChoose={(ids, coParentId) => link(selected, role, ids, coParentId)}
                        onElsewhere={(person, coParentId) => {
                          if (person.id === selected.id) return;
                          setPersons((all) => (all.some(({ id }) => id === person.id) ? all : [...all, person]));
                          link(selected, role, [person.id], coParentId);
                        }}
                      />
                    ) : (
                      canAdd && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setPicking(role);
                            setMessage(null);
                          }}
                          className="mt-2 min-h-12 w-full rounded-xl border-2 border-dashed border-stone-300 px-4 text-left text-base font-semibold text-teal-700 hover:border-teal-500 hover:bg-teal-50 disabled:opacity-50 dark:border-stone-600 dark:text-teal-300 dark:hover:bg-teal-900/30"
                        >
                          + {t(`add.${role}`)}
                        </button>
                      )
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-stone-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-stone-700">
                <Link href="/dashboard/members/new" className="inline-flex min-h-11 items-center text-base text-stone-600 underline dark:text-stone-300">
                  {t("addPerson")}
                </Link>
                {next && (
                  <button type="button" onClick={() => open(next.id)} className="btn-primary min-h-12 text-base">
                    {t("next", { name: next.full_name })} <ArrowRight className="size-5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmModal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={busy}
        variant="danger"
        title={t("removeTitle")}
        description={t("removeDescription", { a: selected?.full_name ?? "", b: removing?.person.full_name ?? "" })}
        confirmText={t("remove")}
      />
    </div>
  );
}
