"use client";

import { familyOrder } from "@/lib/tree/generations";
import { toPlain } from "@/utils/plain";
import SearchSelect from "@/components/SearchSelect";
import { bulkDeleteMembers } from "@/app/actions/member";
import PersonCard from "@/components/PersonCard";
import { Branch, Person, Relationship } from "@/types";
import {
  ArrowsDownUp,
  CheckSquare,
  CaretDown,
  CaretRight,
  Download,
  Funnel,
  List,
  Plus,
  Printer,
  MagnifyingGlass,
  Square,
  Trash,
  TextAa,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { CHILD_TYPES, MARRIAGE_TYPES } from "@/lib/kinship/links";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useDashboard } from "./DashboardContext";
import PrintMemberList from "./PrintMemberList";
import { useUser } from "./UserProvider";

export default function DashboardMemberList({
  onChanged,
  initialPersons,
  branches = [],
  canEdit = false,
  relationships = [],
}: {
  onChanged?: () => void;
  initialPersons: Person[];
  branches?: Branch[];
  canEdit?: boolean;
  relationships?: Relationship[];
}) {
  const t = useTranslations("dashboardWorkflow");
  const tMissing = useTranslations("dashboardFamily.missing");
  const tMembers = useTranslations("members");
  const tCommon = useTranslations("common");
  const tStats = useTranslations("stats");
  const { setShowCreateMember, verticalName, setVerticalName } = useDashboard();
  const { isAdmin } = useUser().family;
  const router = useRouter();
  const searchParams = useSearchParams();

  // Build branches map for quick lookup
  const branchesMap = useMemo(() => {
    const m = new Map<string, Branch>();
    for (const b of branches) m.set(b.id, b);
    return m;
  }, [branches]);

  // Helper to get branch info for a person
  const getBranch = (person: Person) => person.branch_id ? branchesMap.get(person.branch_id) : undefined;

  // The page is rendered per request, so the server sees the same parameters.
  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") ?? "");
  const [sortOption, setSortOption] = useState(searchParams.get("sort") ?? "generation_asc");
  const [filterOption, setFilterOption] = useState(searchParams.get("filter") ?? "all");
  const [generationFilter, setGenerationFilter] = useState(searchParams.get("gen") ?? "all");
  const [branchFilter, setBranchFilter] = useState(searchParams.get("branch") ?? "all");
  const [birthYearMin, setBirthYearMin] = useState(searchParams.get("ymin") ?? "");
  const [birthYearMax, setBirthYearMax] = useState(searchParams.get("ymax") ?? "");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkMode, setBulkMode] = useState(false);
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [groupByFamily, setGroupByFamily] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync filters to URL params
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, val: string, def: string) => {
      if (val && val !== def) params.set(key, val); else params.delete(key);
    };
    set("q", searchTerm, "");
    set("sort", sortOption, "generation_asc");
    set("filter", filterOption, "all");
    set("gen", generationFilter, "all");
    set("branch", branchFilter, "all");
    set("ymin", birthYearMin, "");
    set("ymax", birthYearMax, "");
    const newSearch = params.toString();
    const current = searchParams.toString();
    if (newSearch !== current) {
      router.replace(`?${newSearch}`, { scroll: false });
    }
  }, [searchTerm, sortOption, filterOption, generationFilter, branchFilter, birthYearMin, birthYearMax, router, searchParams]);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const places = useMemo(() => familyOrder(initialPersons, relationships), [initialPersons, relationships]);

  const generations = useMemo(() => {
    const gens = new Set<number>();
    initialPersons.forEach((p) => {
      if (p.generation != null) gens.add(p.generation);
    });
    return Array.from(gens).sort((a, b) => a - b);
  }, [initialPersons]);

  const filteredPersons = useMemo(() => {
    const normSearch = toPlain(searchTerm).trim();
    const yMin = birthYearMin ? parseInt(birthYearMin) : null;
    const yMax = birthYearMax ? parseInt(birthYearMax) : null;
    return initialPersons.filter((person) => {
      const normName = toPlain(person.full_name);
      const normOther = toPlain(person.other_names ?? "");
      const matchesSearch =
        !normSearch ||
        normName.includes(normSearch) ||
        normOther.includes(normSearch) ||
        (person.birth_year?.toString().includes(normSearch) ?? false);

      let matchesFilter = true;
      switch (filterOption) {
        case "no_birth_year":
          matchesFilter = !person.birth_year;
          break;
        case "no_memorial_day":
          matchesFilter = person.is_deceased && !(person.lunar_death_day && person.lunar_death_month) && !(person.death_day && person.death_month);
          break;
        case "no_photo":
          matchesFilter = !person.avatar_url;
          break;
        case "male":
          matchesFilter = person.gender === "male";
          break;
        case "female":
          matchesFilter = person.gender === "female";
          break;
        case "in_law_female":
          matchesFilter = person.gender === "female" && person.is_in_law;
          break;
        case "in_law_male":
          matchesFilter = person.gender === "male" && person.is_in_law;
          break;
        case "alive":
          matchesFilter = !person.is_deceased;
          break;
        case "deceased":
          matchesFilter = person.is_deceased;
          break;
        case "first_child":
          matchesFilter = person.birth_order === 1;
          break;
        case "all":
        default:
          matchesFilter = true;
          break;
      }

      const matchesGeneration =
        generationFilter === "all" ||
        person.generation === parseInt(generationFilter);

      const matchesBranch =
        branchFilter === "all" ||
        (branchFilter === "none" ? !person.branch_id : person.branch_id === branchFilter);

      const matchesBirthYear =
        (yMin === null || (person.birth_year ?? 0) >= yMin) &&
        (yMax === null || (person.birth_year ?? 9999) <= yMax);

      return matchesSearch && matchesFilter && matchesGeneration && matchesBranch && matchesBirthYear;
    });
  }, [initialPersons, searchTerm, filterOption, generationFilter, branchFilter, birthYearMin, birthYearMax]);

  // Whose child and whose spouse everyone is, in words.
  const relatives = useMemo(() => {
    const byId = new Map(initialPersons.map((p) => [p.id, p]));
    const parents = new Map<string, Person[]>();
    const spouses = new Map<string, Person[]>();
    const push = (map: Map<string, Person[]>, id: string, other: Person | undefined) => {
      if (other) map.set(id, [...(map.get(id) ?? []), other]);
    };
    for (const { type, person_a, person_b } of relationships) {
      if (CHILD_TYPES.includes(type)) push(parents, person_b, byId.get(person_a));
      else if (MARRIAGE_TYPES.includes(type)) {
        push(spouses, person_a, byId.get(person_b));
        push(spouses, person_b, byId.get(person_a));
      }
    }
    const names = (list: Person[] = []) => list.map((p) => p.full_name).join(", ");
    return new Map(
      initialPersons.map((p) => {
        const father = [...(parents.get(p.id) ?? [])].sort((a, b) => Number(b.gender === "male") - Number(a.gender === "male"));
        return [
          p.id,
          [
            father.length > 0 ? t("childOf", { names: names(father) }) : "",
            spouses.has(p.id) ? t(p.gender === "female" ? "husbandIs" : "wifeIs", { names: names(spouses.get(p.id)) }) : "",
          ].filter(Boolean),
        ] as const;
      }),
    );
  }, [initialPersons, relationships, t]);

  const sortedPersons = useMemo(() => {
    return [...filteredPersons].sort((a, b) => {
      switch (sortOption) {
        case "birth_asc":
          return (a.birth_year || 9999) - (b.birth_year || 9999);
        case "birth_desc":
          return (b.birth_year || 0) - (a.birth_year || 0);
        case "name_asc":
          return a.full_name.localeCompare(b.full_name, "vi");
        case "name_desc":
          return b.full_name.localeCompare(a.full_name, "vi");
        case "updated_desc":
          return (
            new Date(b.updated_at || 0).getTime() -
            new Date(a.updated_at || 0).getTime()
          );
        case "updated_asc":
          return (
            new Date(a.updated_at || 0).getTime() -
            new Date(b.updated_at || 0).getTime()
          );
        case "generation_asc":
          if (a.generation !== b.generation) {
            return (a.generation || 999) - (b.generation || 999);
          }
          return places.get(a.id)!.order - places.get(b.id)!.order;
        case "generation_desc":
          if (b.generation !== a.generation) {
            return (b.generation || 0) - (a.generation || 0);
          }
          return places.get(a.id)!.order - places.get(b.id)!.order;
        default:
          return 0;
      }
    });
  }, [filteredPersons, sortOption, places]);

  const handleExitBulkMode = useCallback(() => {
    setBulkMode(false);
    setSelectedIds(new Set());
    setLastSelectedIndex(null);
  }, []);

  const handleToggleRow = useCallback(
    (id: string, index: number, shiftKey: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (shiftKey && lastSelectedIndex !== null) {
          const start = Math.min(lastSelectedIndex, index);
          const end = Math.max(lastSelectedIndex, index);
          const rangeIds = sortedPersons.slice(start, end + 1).map((p) => p.id);
          const allSelected = rangeIds.every((rid) => next.has(rid));
          rangeIds.forEach((rid) => (allSelected ? next.delete(rid) : next.add(rid)));
        } else {
          if (next.has(id)) { next.delete(id); } else { next.add(id); }
        }
        return next;
      });
      setLastSelectedIndex(index);
    },
    [lastSelectedIndex, sortedPersons]
  );

  const handleSelectAll = useCallback(() => {
    setSelectedIds(new Set(sortedPersons.map((p) => p.id)));
  }, [sortedPersons]);

  const handleDeselectAll = useCallback(() => {
    setSelectedIds(new Set());
    setLastSelectedIndex(null);
  }, []);

  const handleBulkDelete = useCallback(() => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        t("deleteSelectedConfirm", { count: ids.length })
      )
    )
      return;

    startTransition(async () => {
      try {
        const result = await bulkDeleteMembers(ids);
        const deletedCount = result.deleted.length;
        const failedCount = result.failed.length;

        if (deletedCount > 0 && failedCount === 0) {
          showToast("success", t("deleteSuccess", { count: deletedCount }));
        } else if (deletedCount > 0 && failedCount > 0) {
          showToast(
            "error",
            t("deletePartial", { deleted: deletedCount, failed: failedCount })
          );
        } else {
          showToast(
            "error",
            t("deleteFailed", { reason: result.failed[0]?.error ?? t("tryAgain") })
          );
        }

        setSelectedIds(new Set());
        setLastSelectedIndex(null);
        (onChanged ?? router.refresh)();
      } catch {
        showToast("error", t("unexpectedError"));
      }
    });
  }, [selectedIds, router, onChanged, showToast, t]);

  const handleBulkExport = useCallback(() => {
    const ids = selectedIds;
    const exportData = sortedPersons
      .filter((p) => ids.has(p.id))
      .map(({ id, full_name, birth_year, gender, generation, is_deceased }) => ({
        id,
        full_name,
        birth_year,
        gender,
        generation,
        is_deceased,
      }));

    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `giapha-export-selected-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [selectedIds, sortedPersons]);

  const chevronDown = (    <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
      <svg className="size-4 text-stone-500 dark:text-stone-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  );

  const byGeneration = sortOption.startsWith("generation");

  const isFiltered =
    searchTerm !== "" || filterOption !== "all" || generationFilter !== "all" ||
    branchFilter !== "all" || birthYearMin !== "" || birthYearMax !== "";

  const advancedFilterCount =
    (filterOption !== "all" ? 1 : 0) +
    (generationFilter !== "all" ? 1 : 0) +
    (branchFilter !== "all" ? 1 : 0) +
    (birthYearMin !== "" ? 1 : 0) +
    (birthYearMax !== "" ? 1 : 0);

  // Build family groups: each "parent" (or root person) + their direct children
  const familyGroups = useMemo(() => {
    if (!groupByFamily) return null;
    const personsById = new Map(sortedPersons.map((p) => [p.id, p]));
    // Single-pass: build parent→children and spouse maps from relationships
    const parentToChildren = new Map<string, string[]>();
    const spouseMap = new Map<string, string[]>();
    for (const r of relationships) {
      if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
        (parentToChildren.get(r.person_a) ?? (parentToChildren.set(r.person_a, []), parentToChildren.get(r.person_a)!)).push(r.person_b);
      } else if (r.type === "marriage" || r.type === "spouse") {
        (spouseMap.get(r.person_a) ?? (spouseMap.set(r.person_a, []), spouseMap.get(r.person_a)!)).push(r.person_b);
        (spouseMap.get(r.person_b) ?? (spouseMap.set(r.person_b, []), spouseMap.get(r.person_b)!)).push(r.person_a);
      }
    }
    // A "family head" is anyone in filteredPersons who has children in filteredPersons
    const groups: Array<{ head: Person; spouses: Person[]; children: Person[] }> = [];
    const includedAsChild = new Set<string>();
    const includedAsSpouse = new Set<string>();
    for (const p of sortedPersons) {
      const children = (parentToChildren.get(p.id) ?? [])
        .filter((cid) => personsById.has(cid))
        .map((cid) => personsById.get(cid)!);
      if (children.length > 0) {
        const spouses = (spouseMap.get(p.id) ?? [])
          .filter((sid) => personsById.has(sid))
          .map((sid) => personsById.get(sid)!);
        groups.push({ head: p, spouses, children });
        children.forEach((c) => includedAsChild.add(c.id));
        spouses.forEach((s) => includedAsSpouse.add(s.id));
      }
    }
    // Add persons that aren't heads, spouses, or children as standalone
    const headIds = new Set(groups.map((g) => g.head.id));
    const standalone = sortedPersons.filter(
      (p) => !headIds.has(p.id) && !includedAsChild.has(p.id) && !includedAsSpouse.has(p.id),
    );
    return { groups, standalone };
  }, [groupByFamily, sortedPersons, relationships]);

  return (
    <>
      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-lg text-sm font-medium transition-all ${
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          {toast.message}
          <button onClick={() => setToast(null)} className="opacity-80 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="mb-6 relative">
        <div className="flex flex-col gap-4 glass-panel p-4 sm:p-5 rounded-2xl shadow-sm transition-all duration-300 relative z-10 w-full">
          {/* Row 1: search + add button */}
          <div className="flex flex-col gap-3">
            <div className="relative w-full group glass-panel rounded-xl flex items-center shadow-xs focus-within:ring-2 focus-within:ring-teal-500/30 transition-all overflow-hidden border border-white/20 dark:border-stone-700/50">
              <div className="pl-3.5 pr-2 flex items-center justify-center pointer-events-none">
                <MagnifyingGlass weight="duotone" className="size-4.5 text-stone-500 dark:text-stone-400 group-focus-within:text-teal-500 transition-colors" />
              </div>
              <input
                type="text"
                aria-label={t("memberSearch")}
                placeholder={t("memberSearchPlaceholder")}
                className="bg-transparent text-stone-900 dark:text-stone-100 w-full min-h-12 py-2.5 pr-4 placeholder-stone-500 focus:outline-none text-base transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && !bulkMode && (
                <button
                  onClick={() => setBulkMode(true)}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200/80 bg-white/90 text-stone-600 hover:border-teal-400 hover:text-teal-600 text-sm font-medium shadow-sm transition-all no-print dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-400 dark:hover:text-teal-400"
                >
                  <CheckSquare weight="duotone" className="size-4" />
                  {t("selectMultiple")}
                </button>
              )}
              <button
                onClick={() => window.print()}
                aria-label={t("printList")}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200/80 bg-white/90 text-stone-600 hover:border-teal-400 hover:text-teal-600 text-sm font-medium shadow-sm transition-all no-print dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-400 dark:hover:text-teal-400"
              >
                <Printer weight="duotone" className="size-4" />
                <span className="hidden sm:inline">{t("printList")}</span>
              </button>
              {/* Family group view toggle */}
              <button
                onClick={() => setGroupByFamily(!groupByFamily)}
                title={groupByFamily ? t("flatList") : t("groupByFamily")}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-sm font-medium shadow-sm transition-all no-print ${
                  groupByFamily
                    ? "border-teal-400 bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                    : "border-stone-200/80 bg-white/90 text-stone-600 hover:border-teal-400 hover:text-teal-600 dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-400 dark:hover:text-teal-400"
                }`}
              >
                {groupByFamily ? <List weight="bold" className="size-4" /> : <UsersThree weight="duotone" className="size-4" />}
                <span className="hidden sm:inline">{groupByFamily ? t("list") : t("byFamily")}</span>
              </button>
              {/* Vertical names toggle */}
              <button
                onClick={() => setVerticalName(!verticalName)}
                title={verticalName ? t("horizontalNames") : t("verticalNames")}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-sm font-medium shadow-sm transition-all no-print ${
                  verticalName
                    ? "border-teal-400 bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300"
                    : "border-stone-200/80 bg-white/90 text-stone-600 hover:border-teal-400 hover:text-teal-600 dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-400 dark:hover:text-teal-400"
                }`}
              >
                <TextAa weight="duotone" className="size-4" />
                <span className="hidden sm:inline">{verticalName ? t("nameHorizontal") : t("nameVertical")}</span>
              </button>
              {canEdit && (
                <button
                  onClick={() => setShowCreateMember(true)}
                  className="btn-primary no-print"
                >
                  <Plus className="size-4" strokeWidth={2.5} />
                  {t("addMember")}
                </button>
              )}
            </div>
          </div>

          {/* Bulk mode toolbar */}
          {canEdit && bulkMode && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-200/60 dark:border-stone-700/60">
              <span className="text-sm font-medium text-stone-700 dark:text-stone-300">
                {t("selectedMembers", { count: selectedIds.size })}
              </span>

              <button
                onClick={handleSelectAll}
                className="text-xs px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-medium transition-colors dark:bg-stone-700 dark:hover:bg-stone-600 dark:text-stone-400"
              >
                {t("selectAll", { count: sortedPersons.length })}
              </button>

              {selectedIds.size > 0 && (
                <button
                  onClick={handleDeselectAll}
                  className="text-xs px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 font-medium transition-colors dark:bg-stone-700 dark:hover:bg-stone-600 dark:text-stone-400"
                >
                  {t("deselectAll")}
                </button>
              )}

              {selectedIds.size > 0 && (
                <>
                  <button
                    onClick={handleBulkExport}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 font-medium border border-teal-200 transition-colors dark:bg-teal-900/30 dark:hover:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800"
                  >
                    <Download className="size-3.5" />
                    {t("exportSelected", { count: selectedIds.size })}
                  </button>

                  {isAdmin && (
                  <button
                    onClick={handleBulkDelete}
                    disabled={isPending}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-medium border border-rose-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:bg-rose-900/30 dark:hover:bg-rose-900/40 dark:text-rose-300 dark:border-rose-800"
                  >
                    <Trash weight="duotone" className="size-3.5" />
                    {isPending ? t("saving") : t("deleteSelected", { count: selectedIds.size })}
                  </button>
                  )}
                </>
              )}

              <button
                onClick={handleExitBulkMode}
                className="ml-auto flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg text-stone-500 hover:text-stone-700 hover:bg-stone-100 font-medium transition-colors dark:text-stone-400 dark:hover:text-stone-300 dark:hover:bg-stone-700"
              >
                <X className="size-3.5" />
                {t("cancel")}
              </button>
            </div>
          )}

          {/* Row 2: filters + sort */}
          <div className="flex flex-wrap gap-2 sm:gap-3 items-center">
            {/* Mobile Filters toggle */}
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-controls="member-advanced-filters"
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200/80 bg-white/90 text-stone-600 text-sm font-medium shadow-sm min-h-[44px] dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-300"
            >
              <Funnel weight="duotone" className="size-4" />
              {filtersOpen ? t("hideFilters") : t("showFilters")}
              {advancedFilterCount > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-teal-600 text-white text-xs font-bold">
                  {advancedFilterCount}
                </span>
              )}
            </button>

            {/* Advanced filters — always visible on lg, toggle on mobile */}
            <div
              id="member-advanced-filters"
              data-testid="advanced-filters"
              className={`flex flex-wrap gap-2 sm:gap-3 items-center flex-1 ${
                filtersOpen ? "flex" : "hidden"
              } lg:flex`}
            >
              {/* Filter by category */}
              <div className="relative">
                <Funnel weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
                <select
                  className="appearance-none bg-white/90 text-stone-700 w-full sm:w-40 pl-9 pr-8 py-2.5 rounded-xl border border-stone-200/80 shadow-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 hover:border-teal-300 font-medium text-sm transition-all focus:bg-white dark:bg-stone-800/90 dark:text-stone-300 dark:border-stone-700/80 dark:focus:bg-stone-800 dark:hover:border-teal-800"
                  value={filterOption}
                  onChange={(e) => setFilterOption(e.target.value)}
                >
                  <option value="all">{tCommon("all")}</option>
                  <option value="alive">{tStats("living")}</option>
                  <option value="deceased">{tMembers("isDeceased")}</option>
                  <option value="no_memorial_day">{tMissing("memorialDay")}</option>
                  <option value="no_birth_year">{tMissing("birthYear")}</option>
                  <option value="no_photo">{tMissing("photo")}</option>
                  <option value="male">{tMembers("male")}</option>
                  <option value="female">{tMembers("female")}</option>
                  <option value="in_law_female">{tStats("daughterInLaw")}</option>
                  <option value="in_law_male">{tStats("sonInLaw")}</option>
                  <option value="first_child">{tStats("firstborn")}</option>
                </select>
                {chevronDown}
              </div>

              {/* Filter by generation */}
              {generations.length > 0 && (
                <div className="relative">
                  <UsersThree weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
                  <select
                    className="appearance-none bg-white/90 text-stone-700 w-full sm:w-40 pl-9 pr-8 py-2.5 rounded-xl border border-stone-200/80 shadow-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 hover:border-teal-300 font-medium text-sm transition-all focus:bg-white dark:bg-stone-800/90 dark:text-stone-300 dark:border-stone-700/80 dark:focus:bg-stone-800 dark:hover:border-teal-800"
                    value={generationFilter}
                    onChange={(e) => setGenerationFilter(e.target.value)}
                  >
                    <option value="all">{t("allGenerations")}</option>
                    {generations.map((g) => (
                      <option key={g} value={String(g)}>
                        {t("generation", { value: g })}
                      </option>
                    ))}
                  </select>
                  {chevronDown}
                </div>
              )}

              {/* Filter by branch */}
              {branches.length > 0 && (
                <div className="relative">
                  <Funnel weight="duotone" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-teal-500 pointer-events-none" />
                  <SearchSelect
                    label={t("allBranches")}
                    value={branchFilter}
                    onChange={setBranchFilter}
                    options={[{ value: "all", label: t("allBranches") }, { value: "none", label: t("unassignedBranch") }, ...branches.map(({ id, name }) => ({ value: id, label: name }))]}
                    className="min-h-11 w-full rounded-xl border border-stone-200/80 bg-white/90 pr-3 pl-9 text-sm font-medium text-stone-700 shadow-sm hover:border-teal-300 sm:w-44 dark:border-stone-700/80 dark:bg-stone-800/90 dark:text-stone-300"
                  />
                </div>
              )}

              {/* Filter by birth year range */}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  aria-label={t("birthYearFrom")}
                  placeholder={t("birthYearStart")}
                  min={1000}
                  max={new Date().getFullYear()}
                  className="bg-white/90 text-stone-700 w-24 px-3 py-2.5 rounded-xl border border-stone-200/80 shadow-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 text-sm transition-all dark:bg-stone-800/90 dark:text-stone-300 dark:border-stone-700/80"
                  value={birthYearMin}
                  onChange={(e) => setBirthYearMin(e.target.value)}
                />
                <span className="text-stone-500 text-xs dark:text-stone-500">—</span>
                <input
                  type="number"
                  aria-label={t("birthYearTo")}
                  placeholder={t("to")}
                  min={1000}
                  max={new Date().getFullYear()}
                  className="bg-white/90 text-stone-700 w-20 px-3 py-2.5 rounded-xl border border-stone-200/80 shadow-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 text-sm transition-all dark:bg-stone-800/90 dark:text-stone-300 dark:border-stone-700/80"
                  value={birthYearMax}
                  onChange={(e) => setBirthYearMax(e.target.value)}
                />
              </div>
            </div>

            {/* Sort */}
            <div className="relative">
              <ArrowsDownUp weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400 pointer-events-none" />
              <select
                className="appearance-none bg-white/90 text-stone-700 w-full sm:w-60 pl-9 pr-8 py-2.5 rounded-xl border border-stone-200/80 shadow-sm focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 hover:border-teal-300 font-medium text-sm transition-all focus:bg-white dark:bg-stone-800/90 dark:text-stone-300 dark:border-stone-700/80 dark:focus:bg-stone-800 dark:hover:border-teal-800"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
              >
                <option value="birth_asc">{t("sort.birthAsc")}</option>
                <option value="birth_desc">{t("sort.birthDesc")}</option>
                <option value="name_asc">{t("sort.nameAsc")}</option>
                <option value="name_desc">{t("sort.nameDesc")}</option>
                <option value="updated_desc">{t("sort.updatedDesc")}</option>
                <option value="updated_asc">{t("sort.updatedAsc")}</option>
                <option value="generation_asc">{t("sort.generationAsc")}</option>
                <option value="generation_desc">{t("sort.generationDesc")}</option>
              </select>
              {chevronDown}
            </div>

            {/* Result count + clear filter */}
            <div className="ml-auto flex items-center gap-3">
              <span className="text-sm text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-stone-700 dark:text-stone-300">
                  {sortedPersons.length}
                </span>
                {isFiltered && (
                  <span className="text-stone-500 dark:text-stone-400"> / {initialPersons.length}</span>
                )}{" "}
                {tStats("person")}
              </span>
              {isFiltered && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setFilterOption("all");
                    setGenerationFilter("all");
                    setBranchFilter("all");
                    setBirthYearMin("");
                    setBirthYearMax("");
                  }}
                  className="text-xs text-teal-600 hover:text-teal-700 font-semibold hover:underline transition-colors dark:text-teal-400 dark:hover:text-teal-300"
                >
                  {t("resetFilters")}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {sortedPersons.length > 0 ? (
        groupByFamily && familyGroups ? (
          /* ── Family Group View ───────────────────────────────── */
          <div className="space-y-4">
            {familyGroups.groups.map(({ head, spouses, children }) => {
              const isCollapsed = collapsedGroups.has(head.id);
              const spouseNames = spouses.map((s) => s.full_name).join(", ");
              return (
                <div key={head.id} className="border border-stone-200 dark:border-stone-700 rounded-2xl overflow-hidden bg-white/60 dark:bg-stone-800/60">
                  {/* Group header */}
                  <button
                    className="w-full flex items-center gap-2 px-4 py-3 bg-stone-50 hover:bg-teal-50 transition-colors text-left dark:bg-stone-800 dark:hover:bg-teal-900/30"
                    onClick={() => {
                      setCollapsedGroups((prev) => {
                        const next = new Set(prev);
                        if (next.has(head.id)) next.delete(head.id);
                        else next.add(head.id);
                        return next;
                      });
                    }}
                  >
                    {isCollapsed ? <CaretRight weight="bold" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" /> : <CaretDown weight="bold" className="size-4 text-teal-500 shrink-0" />}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
                      <span className="font-semibold text-stone-800 text-sm dark:text-stone-100">{head.full_name}</span>
                      {spouseNames && (
                        <span className="text-xs text-stone-500 dark:text-stone-400">& {spouseNames}</span>
                      )}
                    </div>
                    {head.generation && <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">{t("generation", { value: head.generation })}</span>}
                    <span className="ml-auto text-xs text-stone-500 dark:text-stone-400 shrink-0">{t("membersCount", { count: children.length })}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {/* Parent + Spouse cards */}
                      <PersonCard person={head} branch={getBranch(head)} showVerticalName={verticalName} relatives={relatives.get(head.id)} />
                      {spouses.map((spouse) => (
                        <PersonCard key={spouse.id} person={spouse} branch={getBranch(spouse)} showVerticalName={verticalName} relatives={relatives.get(spouse.id)} />
                      ))}
                      {/* Children */}
                      {children.map((child) => (
                        <PersonCard key={child.id} person={child} branch={getBranch(child)} showVerticalName={verticalName} relatives={relatives.get(child.id)} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {/* Standalone persons */}
            {familyGroups.standalone.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {familyGroups.standalone.map((person) => (
                  <PersonCard key={person.id} person={person} branch={getBranch(person)} showVerticalName={verticalName} relatives={relatives.get(person.id)} />
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ── Flat Grid View ──────────────────────────────────── */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedPersons.map((person, index) => (
              <Fragment key={person.id}>
              {byGeneration && (index === 0 || sortedPersons[index - 1].generation !== person.generation) && (
                <h2 className="col-span-full -mb-2 flex items-baseline gap-2 border-b border-stone-200 pb-1 font-serif text-xl font-bold text-stone-800 dark:border-stone-700 dark:text-stone-100">
                  {person.generation != null ? t("generation", { value: person.generation }) : t("noGeneration")}
                  <span className="font-sans text-sm font-medium text-stone-600 dark:text-stone-300">
                    {sortedPersons.filter((other) => other.generation === person.generation).length} {tStats("person")}
                  </span>
                </h2>
              )}
              <div
                className={`relative rounded-2xl transition-all duration-150 ${
                  bulkMode
                    ? `cursor-pointer ring-2 ${
                        selectedIds.has(person.id)
                          ? "ring-teal-400 bg-teal-50 dark:bg-teal-900/30"
                          : "ring-transparent hover:ring-teal-200"
                      }`
                    : ""
                }`}
                onClick={
                  bulkMode
                    ? (e) => handleToggleRow(person.id, index, e.shiftKey)
                    : undefined
                }
              >
                {bulkMode && (
                  <div className="absolute top-3 left-3 z-10 pointer-events-none">
                    {selectedIds.has(person.id) ? (
                      <CheckSquare weight="duotone" className="size-5 text-teal-500 drop-shadow" />
                    ) : (
                      <Square weight="duotone" className="size-5 text-stone-500 dark:text-stone-400 drop-shadow" />
                    )}
                  </div>
                )}
                <PersonCard person={person} branch={getBranch(person)} showVerticalName={verticalName} relatives={relatives.get(person.id)} />
              </div>
              </Fragment>
            ))}
          </div>
        )
      ) : (
        <div className="text-center py-12 text-stone-500 dark:text-stone-400 italic">
          {initialPersons.length > 0
            ? t("noMatchingMembers")
            : t("noMembersYet")}
        </div>
      )}

      <PrintMemberList persons={sortedPersons} />
    </>
  );
}
