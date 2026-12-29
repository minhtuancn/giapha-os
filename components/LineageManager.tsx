"use client";

import { Person, Relationship } from "@/types";
import { apiClient } from "@/utils/api/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  Warning,
  CheckCircle,
  CaretDown,
  CaretUp,
  CircleNotch,
  ArrowClockwise,
  Sparkle,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

interface LineageManagerProps {
  persons: Person[];
  relationships: Relationship[];
  canEdit: boolean;
}

interface ComputedUpdate {
  id: string;
  full_name: string;
  old_generation: number | null;
  new_generation: number | null;
  old_birth_order: number | null;
  new_birth_order: number | null;
  changed: boolean;
}

// ─── Algorithm helpers ────────────────────────────────────────────────────────

function computeGenerations(
  persons: Person[],
  relationships: Relationship[],
): Map<string, number> {
  // Build child→parents map (only biological/adopted relationships)
  const childParents = new Map<string, string[]>();
  // Build parent→children map
  const parentChildren = new Map<string, string[]>();

  for (const r of relationships) {
    if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
      // person_a = parent, person_b = child
      if (!childParents.has(r.person_b)) childParents.set(r.person_b, []);
      childParents.get(r.person_b)!.push(r.person_a);

      if (!parentChildren.has(r.person_a)) parentChildren.set(r.person_a, []);
      parentChildren.get(r.person_a)!.push(r.person_b);
    }
  }

  // Build marriage map: person → spouses
  const spouseMap = new Map<string, string[]>();
  for (const r of relationships) {
    if (r.type === "marriage" || r.type === "spouse") {
      if (!spouseMap.has(r.person_a)) spouseMap.set(r.person_a, []);
      spouseMap.get(r.person_a)!.push(r.person_b);
      if (!spouseMap.has(r.person_b)) spouseMap.set(r.person_b, []);
      spouseMap.get(r.person_b)!.push(r.person_a);
    }
  }

  // Roots = persons who have NO parents AND NO spouses
  // (If they have a spouse, we'll try to get their generation from the spouse later or vice versa)
  const trueRoots = persons.filter(
    (p) => !childParents.has(p.id) && !spouseMap.has(p.id),
  );

  // Also include persons who have spouses, but neither they nor any of their spouses have parents
  // (to jumpstart disconnected families)
  const processedRoots = new Set(trueRoots.map((p) => p.id));
  for (const p of persons.filter(
    (p) => !childParents.has(p.id) && spouseMap.has(p.id),
  )) {
    const spouses = spouseMap.get(p.id) || [];
    const anySpouseHasParents = spouses.some((sId) => childParents.has(sId));
    if (
      !anySpouseHasParents &&
      !processedRoots.has(p.id) &&
      !spouses.some((sId) => processedRoots.has(sId))
    ) {
      // If neither this person nor their spouse has parents, pick one as a root
      trueRoots.push(p);
      processedRoots.add(p.id);
    }
  }

  const genMap = new Map<string, number>();

  // BFS from roots
  const queue: Array<{ id: string; gen: number }> = trueRoots.map((r) => ({
    id: r.id,
    gen: 1,
  }));

  while (queue.length > 0) {
    const { id, gen } = queue.shift()!;

    // Use the longest path (deepest generation)
    // If we've already found a path that makes this person an equal or deeper generation, stop
    if (genMap.has(id) && gen <= genMap.get(id)!) {
      continue;
    }

    genMap.set(id, gen);

    // Propagate to children
    const children = parentChildren.get(id) || [];
    for (const childId of children) {
      queue.push({ id: childId, gen: gen + 1 });
    }

    // Propagate to spouses to ensure they process their children too,
    // and they get an equal generation.
    const spouses = spouseMap.get(id) || [];
    for (const spouseId of spouses) {
      // We don't want to endlessly loop between spouses, so only push if spouse has a smaller/no generation
      if (!genMap.has(spouseId) || gen > genMap.get(spouseId)!) {
        queue.push({ id: spouseId, gen: gen });
      }
    }
  }

  // Fallback for anyone missed (e.g. disconnected loops)
  // Assign generation to spouses based on their partner's generation
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of persons) {
      if (genMap.has(p.id)) continue;
      const spouses = spouseMap.get(p.id) || [];
      for (const spouseId of spouses) {
        if (genMap.has(spouseId)) {
          genMap.set(p.id, genMap.get(spouseId)!);
          changed = true;
          break;
        }
      }
    }
  }

  // Persons not reachable from any root (orphaned or disconnected in-laws)
  // leave generation as null -- we don't assign them
  return genMap;
}

function computeBirthOrders(
  persons: Person[],
  relationships: Relationship[],
): Map<string, number> {
  // For each parent→children group, sort by birth_year and assign order
  const parentChildren = new Map<string, Set<string>>();

  for (const r of relationships) {
    if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
      if (!parentChildren.has(r.person_a))
        parentChildren.set(r.person_a, new Set());
      parentChildren.get(r.person_a)!.add(r.person_b);
    }
  }

  const personsById = new Map(persons.map((p) => [p.id, p]));
  const orderMap = new Map<string, number>();

  for (const [, childIds] of parentChildren) {
    // Sort children by birth_year (nulls last), then by name alphabetically
    const sorted = Array.from(childIds).sort((a, b) => {
      const pa = personsById.get(a);
      const pb = personsById.get(b);
      const aYear = pa?.birth_year ?? Infinity;
      const bYear = pb?.birth_year ?? Infinity;
      if (aYear !== bYear) return aYear - bYear;
      return (pa?.full_name ?? "").localeCompare(pb?.full_name ?? "", "vi");
    });

    // Only assign order to non-in-law children
    let order = 1;
    for (const childId of sorted) {
      const p = personsById.get(childId);
      if (p && !p.is_in_law) {
        // Keep the largest order if already assigned from another parent
        // (e.g., father has 3 kids, mother has 1 kid. the mother's 1st kid might be father's 3rd. assign 3rd)
        if (!orderMap.has(childId) || orderMap.get(childId)! < order) {
          orderMap.set(childId, order);
        }
        order++;
      }
    }
  }

  return orderMap;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function LineageManager({
  persons,
  relationships,
  canEdit,
}: LineageManagerProps) {
  const t = useTranslations("lineage");
  const [updates, setUpdates] = useState<ComputedUpdate[] | null>(null);
  const [computing, setComputing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const handleCompute = () => {
    setComputing(true);
    setApplied(false);
    setError(null);

    try {
      const genMap = computeGenerations(persons, relationships);
      const orderMap = computeBirthOrders(persons, relationships);

      const result: ComputedUpdate[] = persons.map((p) => {
        const newGen = genMap.has(p.id) ? genMap.get(p.id)! : null;
        const newOrder = orderMap.has(p.id) ? orderMap.get(p.id)! : null;
        return {
          id: p.id,
          full_name: p.full_name,
          old_generation: p.generation,
          new_generation: newGen,
          old_birth_order: p.birth_order,
          new_birth_order: newOrder,
          changed: newGen !== p.generation || newOrder !== p.birth_order,
        };
      });

      // Sort: changed first, then by new generation, then by new birth_order
      result.sort((a, b) => {
        if (a.changed !== b.changed) return a.changed ? -1 : 1;
        const gA = a.new_generation ?? 999;
        const gB = b.new_generation ?? 999;
        if (gA !== gB) return gA - gB;
        const oA = a.new_birth_order ?? 999;
        const oB = b.new_birth_order ?? 999;
        return oA - oB;
      });

      setUpdates(result);
    } catch (err) {
      setError(readableError(err, t("calculationError")));
    } finally {
      setComputing(false);
    }
  };

  const handleApply = async () => {
    if (!canEdit || !updates) return;
    setApplying(true);
    setError(null);

    try {
      const changedOnly = updates.filter((u) => u.changed);
      // Prepare updates for batch endpoint
      const updatePayload = changedOnly.map((u) => ({
        id: u.id,
        generation: u.new_generation,
        birth_order: u.new_birth_order,
      }));

      const response = await apiClient.patch("/api/v1/persons/batch-update", {
        updates: updatePayload,
      });

      if (response.error) {
        setError(readableError(response.error, t("updateError")));
        return;
      }

      setApplied(true);
    } catch (err) {
      setError(readableError(err, t("updateError")));
    } finally {
      setApplying(false);
    }
  };

  const changedCount = updates?.filter((u) => u.changed).length ?? 0;
  const displayedRows = showAll
    ? (updates ?? [])
    : (updates ?? []).slice(0, 20);

  return (
    <div className="space-y-6">
      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleCompute}
          disabled={computing || applying}
          className="btn-secondary"
        >
          {computing ? (
            <CircleNotch className="size-4 animate-spin" />
          ) : (
            <Sparkle weight="duotone" className="size-4" />
          )}
          {computing ? t("computing") : t("compute")}
        </button>

        {canEdit && updates && changedCount > 0 && !applied && (
          <button
            onClick={handleApply}
            disabled={applying}
            className="btn-primary"
          >
            {applying ? (
              <CircleNotch className="size-4 animate-spin" />
            ) : (
              <ArrowClockwise className="size-4" />
            )}
            {applying
              ? t("applying")
              : t("apply", { count: changedCount })}
          </button>
        )}
      </div>

      {!canEdit && updates && changedCount > 0 && !applied && (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
        >
          {t("readOnlyHint")}
        </p>
      )}

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl p-4 text-sm font-medium dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800"
          >
            <Warning weight="duotone" className="size-5 shrink-0 mt-0.5" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success */}
      <AnimatePresence>
        {applied && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl p-4 text-sm font-semibold dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
          >
            <CheckCircle weight="duotone" className="size-5 shrink-0" />
            {t("applySuccess", { count: changedCount })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Preview table */}
      {updates && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm text-stone-500 dark:text-stone-400 font-medium">
              <span className="text-stone-800 font-bold dark:text-stone-100">{changedCount}</span>{" "}
              {t("membersWillUpdate")} /&nbsp;
              <span className="text-stone-800 font-bold dark:text-stone-100">
                {updates.length}
              </span>{" "}
              {t("total")}
            </p>
          </div>

          <div className="rounded-2xl border border-stone-200/80 dark:border-stone-700/80 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="table-cards w-full text-sm">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200/80 dark:border-stone-700/80 dark:bg-stone-800/60">
                    <th className="text-left px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">
                      {t("table.name")}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">
                      {t("table.generation")}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-stone-600 whitespace-nowrap dark:text-stone-300">
                      {t("table.birthOrder")}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-stone-600 dark:text-stone-300">
                      {t("table.status")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((u, i) => (
                    <tr
                      key={u.id}
                      className={`border-b border-stone-100 last:border-0 transition-colors ${
                        u.changed ? "bg-teal-50/40" : ""
                      } ${i % 2 === 0 && !u.changed ? "bg-white dark:bg-stone-800" : !u.changed ? "bg-stone-50/30" : ""}`}
                    >
                      <td data-label={t("table.name")} className="px-4 py-3 font-medium text-stone-800 dark:text-stone-100">
                        {u.full_name}
                      </td>
                      <td data-label={t("table.generation")} className="px-4 py-3 text-center">
                        <span className="text-stone-500 dark:text-stone-400">
                          {u.old_generation ?? "—"}
                        </span>
                        {u.old_generation !== u.new_generation && (
                          <>
                            <span className="mx-2 text-stone-300">→</span>
                            <span className="font-bold text-teal-700 dark:text-teal-300">
                              {u.new_generation ?? "—"}
                            </span>
                          </>
                        )}
                      </td>
                      <td data-label={t("table.birthOrder")} className="px-4 py-3 text-center">
                        <span className="text-stone-500 dark:text-stone-400">
                          {u.old_birth_order ?? "—"}
                        </span>
                        {u.old_birth_order !== u.new_birth_order && (
                          <>
                            <span className="mx-2 text-stone-300">→</span>
                            <span className="font-bold text-teal-700 dark:text-teal-300">
                              {u.new_birth_order ?? "—"}
                            </span>
                          </>
                        )}
                      </td>
                      <td data-label={t("table.status")} className="px-4 py-3 text-center">
                        {u.changed ? (
                          <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-700 border border-teal-200/60 dark:bg-teal-900/40 dark:text-teal-300 dark:border-teal-800/60">
                            {t("updated")}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-500 dark:text-stone-400 border border-stone-200/60 dark:border-stone-700/60 dark:bg-stone-700">
                            {t("unchanged")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {updates.length > 20 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="mt-3 flex items-center gap-1.5 text-sm font-medium text-stone-500 dark:text-stone-400 hover:text-teal-700 transition-colors mx-auto dark:hover:text-teal-300"
            >
              {showAll ? (
                <>
                  <CaretUp weight="bold" className="size-4" /> {t("collapse")}
                </>
              ) : (
                <>
                  <CaretDown weight="bold" className="size-4" /> {t("showAll", { count: updates.length })}
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
