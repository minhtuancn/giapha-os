"use client";

/**
 * AssignSelfToFamily — links the signed-in account to the member that
 * represents the user inside a specific family (phả hệ). Shown on the
 * family dashboard so users who belong to several genealogies (e.g. bên
 * nội, bên ngoại) can easily attach themselves to each one.
 *
 * The person search is scoped to the current family via the x-family-id
 * header (apiClient reads localStorage current_family_id).
 */

import { selectFamily } from "@/utils/family/selection";
import { toPlain } from "@/utils/plain";
import { apiClient } from "@/utils/api/client";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle,
  CircleNotch,
  Link as LinkIcon,
  MagnifyingGlass,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import { readableError } from "@/utils/readableError";

interface Person {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

interface MeProfile {
  linked_person_id: string | null;
}

interface Props {
  familyId: string;
  familyName: string;
  familySlug: string;
}

export default function AssignSelfToFamily({
  familyId,
  familyName,
  familySlug,
}: Props) {
  const t = useTranslations("assignSelf");
  const tCommon = useTranslations("common");

  const [profile, setProfile] = useState<MeProfile | null>(null);
  const [persons, setPersons] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);

  /* ---- fetch profile + this family's persons ---- */
  useEffect(() => {
    try {
      selectFamily(familyId);
    } catch {
      // storage unavailable — non-fatal
    }
    let cancelled = false;
    async function load() {
      try {
        const [meRes, personsRes] = await Promise.all([
          apiClient.get<{ profile: MeProfile }>("/api/v1/me"),
          apiClient.get<{ persons: Person[] }>(
            "/api/v1/persons?limit=1000&order_by=full_name&order_direction=asc",
          ),
        ]);
        if (cancelled) return;
        if (meRes.data?.profile) setProfile(meRes.data.profile);
        if (personsRes.data?.persons) setPersons(personsRes.data.persons);
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [familyId]);

  /* ---- close dropdown on outside click ---- */
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  /* ---- derived ---- */
  const linkedPerson = useMemo(
    () => persons.find((p) => p.id === profile?.linked_person_id) ?? null,
    [persons, profile?.linked_person_id],
  );

  const filtered = useMemo(
    () =>
      search
        ? persons.filter((p) =>
            toPlain(p.full_name).includes(toPlain(search).trim()),
          )
        : persons,
    [search, persons],
  );

  const currentlySelected = useMemo(
    () => persons.find((p) => p.id === selectedId) ?? null,
    [persons, selectedId],
  );

  /* ---- select ---- */
  function handleSelect(personId: string) {
    setSelectedId(personId);
    setOpen(false);
    setSearch("");
  }

  /* ---- save link ---- */
  async function handleSave() {
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await apiClient.patch("/api/v1/me", {
        linked_person_id: selectedId,
      });
      if (res.error) throw new Error(res.error.message);
      setProfile((prev) =>
        prev ? { ...prev, linked_person_id: selectedId } : prev,
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(readableError(err, tCommon("actionFailed")));
    } finally {
      setSaving(false);
    }
  }

  /* ---- unlink ---- */
  async function handleUnlink() {
    if (
      !window.confirm(
        t("unlinkConfirm") + (linkedPerson ? ` "${linkedPerson.full_name}"` : ""),
      )
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await apiClient.patch("/api/v1/me", {
        linked_person_id: null,
      });
      if (res.error) throw new Error(res.error.message);
      setProfile((prev) =>
        prev ? { ...prev, linked_person_id: null } : prev,
      );
      setSelectedId(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(readableError(err, tCommon("actionFailed")));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400 py-3">
        <CircleNotch className="size-4 animate-spin" />
        <span>{t("loading")}</span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-5">
      <div className="flex items-center gap-2 mb-1">
        <UserCircle weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
        <h3 className="text-sm font-bold text-stone-800 dark:text-stone-100">
          {t("title")}
        </h3>
        {linkedPerson && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle weight="fill" className="size-3.5" />
            {t("linked")}
          </span>
        )}
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400 mb-4">
        {t("description", { family: familyName })}
      </p>

      {linkedPerson ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-xl bg-teal-50 dark:bg-teal-900/20 px-3 py-2 text-sm font-medium text-teal-800 dark:text-teal-200">
            <UserCircle weight="fill" className="size-5" />
            {linkedPerson.full_name}
            {linkedPerson.birth_year ? ` (${linkedPerson.birth_year})` : ""}
          </span>
          <a
            href={`/dashboard/members?family=${familySlug}&person=${linkedPerson.id}`}
            className="text-xs font-medium text-teal-600 hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
          >
            {t("viewProfile")}
          </a>
          <button
            type="button"
            onClick={handleUnlink}
            disabled={saving}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-600 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 dark:text-stone-300 dark:hover:bg-stone-700 transition-colors disabled:opacity-50"
          >
            <X weight="bold" className="size-3.5" />
            {t("unlinkBtn")}
          </button>
        </div>
      ) : (
        <div ref={boxRef} className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex w-full items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-600 bg-stone-50 dark:bg-stone-700/40 px-3 py-2.5 text-sm text-stone-600 dark:text-stone-300 hover:border-teal-400 transition-colors"
          >
            <MagnifyingGlass className="size-4 shrink-0" />
            <span className="flex-1 truncate text-left">
              {currentlySelected?.full_name ?? t("searchPlaceholder")}
            </span>
            {currentlySelected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(null);
                }}
                className="text-stone-500 dark:text-stone-400 hover:text-rose-500"
              >
                <X weight="bold" className="size-4" />
              </button>
            )}
          </button>

          {open && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1.5 rounded-xl border border-stone-200 dark:border-stone-600 bg-white dark:bg-stone-800 shadow-lg">
              <div className="p-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  autoFocus
                  className="w-full rounded-lg border border-stone-200 dark:border-stone-600 bg-stone-50 dark:bg-stone-700/40 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="max-h-56 overflow-y-auto p-1.5">
                {filtered.length === 0 ? (
                  <div className="px-3 py-4 text-center">
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      {t("noResults")}
                    </p>
                    <a
                      href={`/dashboard/members?family=${familySlug}`}
                      className="mt-2 inline-block text-xs font-medium text-amber-600 hover:underline dark:text-amber-400"
                    >
                      {t("addMemberHint")}
                    </a>
                  </div>
                ) : (
                  filtered.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelect(p.id)}
                      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-teal-50 dark:hover:bg-teal-900/20 ${
                        p.id === selectedId
                          ? "bg-teal-50 dark:bg-teal-900/20"
                          : ""
                      }`}
                    >
                      <UserCircle className="size-4.5 shrink-0 text-stone-500 dark:text-stone-400" />
                      <span className="flex-1 truncate font-medium text-stone-700 dark:text-stone-200">
                        {p.full_name}
                      </span>
                      {p.birth_year && (
                        <span className="text-xs text-stone-500 dark:text-stone-400">
                          {p.birth_year}
                        </span>
                      )}
                      {p.id === profile?.linked_person_id && (
                        <span className="text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                          {t("myBadge")}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {selectedId && (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                {saving ? (
                  <CircleNotch className="size-4 animate-spin" />
                ) : (
                  <LinkIcon weight="bold" className="size-4" />
                )}
                {t("linkBtn")}
              </button>
              <span className="text-xs text-stone-500 dark:text-stone-400">{t("selectHint")}</span>
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {saved && (
        <p className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle weight="fill" className="size-4" />
          {t("saved")}
        </p>
      )}
    </div>
  );
}
