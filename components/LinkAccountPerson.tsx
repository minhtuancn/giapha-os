"use client";

import { apiClient } from "@/utils/api/client";
import { toPlain } from "@/utils/plain";
import {
  CheckCircle,
  CircleNotch,
  Link as LinkIcon,
  MagnifyingGlass,
  Trash,
  User,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { readableError } from "@/utils/readableError";

/* ---------- types ---------- */
interface Person {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

interface MeProfile {
  linked_person_id: string | null;
}

/* ---------- component ---------- */
export default function LinkAccountPerson() {
  const t = useTranslations("preferences");
  const tCommon = useTranslations("common");

  /* data */
  const [profile, setProfile] = useState<MeProfile | null>(null);
  const [persons, setPersons] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);

  /* ui */
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);

  /* ---- fetch profile + persons on mount ---- */
  useEffect(() => {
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

        if (meRes.data?.profile) {
          setProfile(meRes.data.profile);
        }
        if (personsRes.data?.persons) {
          setPersons(personsRes.data.persons);
        }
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
  }, []);

  /* ---- close dropdown on outside click ---- */
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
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

  /* ---- select a person ---- */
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

  /* ---- loading state ---- */
  if (loading) {
    return (
      <SectionShell>
        <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 py-4">
          <CircleNotch className="size-4 animate-spin" />
          <span className="text-sm">{t("loading")}</span>
        </div>
      </SectionShell>
    );
  }

  return (
    <SectionShell>
      {/* header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400">
            <User weight="duotone" className="size-4" />
          </div>
          <span className="text-sm font-semibold text-stone-700 dark:text-stone-200">
            {t("linkAccountPerson")}
          </span>
        </div>

        {/* current linked badge */}
        {linkedPerson ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-medium border border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-800">
            <CheckCircle weight="fill" className="size-3" />
            {t("linkedPersonCurrent", { name: linkedPerson.full_name })}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-100 text-stone-500 dark:text-stone-400 text-xs font-medium dark:bg-stone-700">
            {t("linkedPersonNone")}
          </span>
        )}
      </div>

      <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{t("linkAccountDescription")}</p>

      {/* person selector */}
      <div className="relative mt-3" ref={searchRef}>
        {/* trigger button */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-sm text-left text-stone-700 dark:text-stone-200 hover:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all outline-none"
        >
          <MagnifyingGlass weight="duotone" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" />
          <span className="flex-1 truncate">
            {currentlySelected
              ? currentlySelected.full_name
              : linkedPerson
                ? linkedPerson.full_name
                : t("linkPersonSelect")}
          </span>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {open ? "▲" : "▼"}
          </span>
        </button>

        {/* dropdown */}
        {open && (
          <div className="absolute z-20 mt-1 w-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl shadow-lg max-h-72 overflow-hidden flex flex-col">
            {/* search input */}
            <div className="p-2 border-b border-stone-100 dark:border-stone-700">
              <div className="relative">
                <MagnifyingGlass
                  weight="duotone"
                  className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400"
                />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("linkPersonSelect")}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            {/* results */}
            <div className="overflow-y-auto flex-1">
              {filtered.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                  {t("none")}
                </p>
              ) : (
                filtered.map((p) => {
                  const isActive = p.id === (selectedId ?? profile?.linked_person_id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelect(p.id)}
                      className={`w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 transition-colors ${
                        isActive
                          ? "bg-amber-50 text-amber-700 font-medium dark:bg-amber-900/30 dark:text-amber-300"
                          : "text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
                      }`}
                    >
                      <span className="truncate flex-1">{p.full_name}</span>
                      {p.birth_year && (
                        <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
                          ({p.birth_year})
                        </span>
                      )}
                      {p.generation != null && (
                        <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
                          {t("generation", { generation: p.generation })}
                        </span>
                      )}
                      {isActive && (
                        <CheckCircle
                          weight="fill"
                          className="size-4 text-amber-500 shrink-0"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* action buttons */}
      <div className="flex items-center gap-2 mt-3">
        {/* "Save link" — visible only when selectedId differs from current */}
        {selectedId && selectedId !== profile?.linked_person_id && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <CircleNotch className="size-4 animate-spin" />
            ) : (
              <LinkIcon weight="duotone" className="size-4" />
            )}
            {t("linkAccountSave")}
          </button>
        )}

        {/* "Unlink" — visible only when currently linked */}
        {profile?.linked_person_id && (
          <button
            type="button"
            onClick={handleUnlink}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-sm font-medium hover:bg-rose-50 disabled:opacity-50 transition-colors dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-900/30"
          >
            <Trash weight="duotone" className="size-4" />
            {t("linkedPersonRemove")}
          </button>
        )}
      </div>

      {/* feedback */}
      {saved && (
        <p className="mt-2 text-xs text-emerald-600 flex items-center gap-1 dark:text-emerald-400">
          <CheckCircle weight="fill" className="size-3" />
          {t("linkAccountSaved")}
        </p>
      )}
      {error && (
        <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>
      )}
    </SectionShell>
  );
}

/* ---------- section shell ---------- */
function SectionShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white/80 dark:bg-stone-800/80 p-6 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm space-y-2">
      {children}
    </div>
  );
}
