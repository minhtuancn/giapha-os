"use client";

import { GenderSign } from "@/components/icons";
import { X } from "@phosphor-icons/react";
import { useLoad } from "@/hooks/useLoad";
import { DashboardContext, useDashboard } from "@/components/DashboardContext";
import { Person, RelationshipType } from "@/types";
import { formatDisplayDate } from "@/utils/dateHelpers";
import { apiClient } from "@/utils/api/client";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useContext, useEffect, useState } from "react";
import Elsewhere from "@/components/relatives/Elsewhere";
import PersonSearchField from "@/components/PersonSearchField";
import DefaultAvatar from "./DefaultAvatar";
import ChildReorderList from "@/components/ChildReorderList";
import { readableError } from "@/utils/readableError";

interface RelationshipManagerProps {
  personId: string;
  isAdmin: boolean;
  canEdit?: boolean;
  personGender: string; // Passed down to calculate default spouse gender
  personGeneration?: number | null; // Auto-fill generation for children
}

interface EnrichedRelationship {
  id: string;
  type: RelationshipType;
  direction:
    | "parent"
    | "child"
    | "spouse"
    | "child_in_law"
    | "step_parent"
    | "step_child"
    | "sibling"
    | "half_sibling"
    | "godparent"
    | "godchild";
  targetPerson: Person;
  note: string | null;
  marriage_order?: number | null;
}

export default function RelationshipManager({
  personId,
  isAdmin,
  canEdit = false,
  personGender,
  personGeneration,
}: RelationshipManagerProps) {
  const t = useTranslations("dashboardWorkflow");
  const tCommon = useTranslations("common");
  const dashboardContext = useContext(DashboardContext);
  const { setMemberModalId } = useDashboard();
  const router = useRouter();

  // If inside DashboardProvider → open modal; otherwise → navigate to full page
  const handlePersonClick = (id: string) => {
    if (dashboardContext !== undefined) {
      setMemberModalId(id);
    } else {
      router.push(`/dashboard/members/${id}`);
    }
  };

  const [relationships, setRelationships] = useState<EnrichedRelationship[]>(
    [],
  );
  const [loading, setLoading] = useState(true);

  // Add Relationship State
  const [isAdding, setIsAdding] = useState(false);
  const [newRelType, setNewRelType] =
    useState<RelationshipType>("biological_child");
  const [newRelDirection, setNewRelDirection] = useState<
    | "parent"
    | "child"
    | "spouse"
    | "step_parent"
    | "step_child"
    | "sibling"
    | "half_sibling"
    | "godparent"
    | "godchild"
  >("parent");
  const [newRelNote, setNewRelNote] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Person[]>([]);
  const [recentMembers, setRecentMembers] = useState<Person[]>([]);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bulk Add State
  const [isAddingBulk, setIsAddingBulk] = useState(false);
  const [selectedSpouseId, setSelectedSpouseId] = useState<string>("");
  const [bulkChildren, setBulkChildren] = useState<
    {
      name: string;
      gender: "male" | "female" | "other";
      birthYear: string;
      isProcessing: boolean;
    }[]
  >([{ name: "", gender: "male", birthYear: "", isProcessing: false }]);

  // Quick Add Spouse State
  const [isAddingSpouse, setIsAddingSpouse] = useState(false);
  const [spouseMode, setSpouseMode] = useState<"new" | "existing">("new");
  const [newSpouseName, setNewSpouseName] = useState("");
  const [newSpouseBirthYear, setNewSpouseBirthYear] = useState("");
  const [newSpouseNote, setNewSpouseNote] = useState("");
  const [newSpouseMarriageOrder, setNewSpouseMarriageOrder] = useState(1);
  const [newSpouseMarriageStartYear, setNewSpouseMarriageStartYear] = useState("");
  const [newSpouseMarriageEndYear, setNewSpouseMarriageEndYear] = useState("");
  // For "existing spouse" mode
  const [spouseSearchTerm, setSpouseSearchTerm] = useState("");
  const [spouseSearchResults, setSpouseSearchResults] = useState<Person[]>([]);
  const [selectedExistingSpouseId, setSelectedExistingSpouseId] = useState<string | null>(null);

  // Add Relationship form — marriage_order when direction=spouse
  const [newRelMarriageOrder, setNewRelMarriageOrder] = useState(1);

  // Fetch relationships
  const fetchRelationships = useCallback(async () => {
    try {
      const response = await apiClient.get(
        `/api/v1/persons/${personId}/relationships`
      );

      if (response.error) {
        console.error("Error fetching relationships:", response.error);
        setLoading(false);
        return;
      }

      const formattedRels = (response.data as any) || [];
      setRelationships(formattedRels);
    } catch (err) {
      console.error("Error fetching relationships:", err);
    } finally {
      setLoading(false);
    }
  }, [personId]);

  useLoad(fetchRelationships);

  // Search for people to add
  useEffect(() => {
    const searchPeople = async () => {
      if (searchTerm.length < 2) {
        setSearchResults([]);
        return;
      }

      const params = new URLSearchParams({
        q: searchTerm,
        limit: "5",
      });

      const response = await apiClient.get(
        `/api/v1/persons/search?${params.toString()}`
      );

      if (!response.error && response.data) {
        setSearchResults((response.data as any).persons || []);
      }
    };

    const timeoutId = setTimeout(searchPeople, 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  // Fetch recent members when opening Add form
  useEffect(() => {
    if (isAdding && recentMembers.length === 0) {
      const fetchRecent = async () => {
        const params = new URLSearchParams({
          limit: "10",
          order_by: "created_at",
          order_direction: "desc",
        });

        const response = await apiClient.get(
          `/api/v1/persons?${params.toString()}`
        );

        if (!response.error && response.data) {
          setRecentMembers((response.data as any).persons || []);
        }
      };
      fetchRecent();
    }
  }, [isAdding, recentMembers.length]);

  // Search existing persons for "existing spouse" mode
  useEffect(() => {
    const searchSpouse = async () => {
      if (spouseSearchTerm.length < 2) {
        setSpouseSearchResults([]);
        return;
      }
      const params = new URLSearchParams({ q: spouseSearchTerm, limit: "6" });
      const response = await apiClient.get(`/api/v1/persons/search?${params.toString()}`);
      if (!response.error && response.data) {
        setSpouseSearchResults((response.data as any).persons || []);
      }
    };
    const t = setTimeout(searchSpouse, 300);
    return () => clearTimeout(t);
  }, [spouseSearchTerm]);

  const handleAddRelationship = async () => {
    if (!selectedTargetId) return;
    setProcessing(true);
    setError(null);

    try {
      let personA = personId;
      let personB = selectedTargetId;

      if (newRelDirection === "parent") {
        personA = selectedTargetId;
        personB = personId;
      } else if (newRelDirection === "child") {
        personA = personId;
        personB = selectedTargetId;
      } else if (newRelDirection === "step_parent") {
        personA = selectedTargetId;
        personB = personId;
      } else if (newRelDirection === "step_child") {
        personA = personId;
        personB = selectedTargetId;
      } else if (newRelDirection === "godparent") {
        personA = selectedTargetId;
        personB = personId;
      } else if (newRelDirection === "godchild") {
        personA = personId;
        personB = selectedTargetId;
      }

      let type: RelationshipType = "biological_child";
      if (newRelDirection === "spouse") {
        type = "marriage";
      } else if (
        newRelDirection === "parent" ||
        newRelDirection === "child"
      ) {
        type = newRelType === "adopted_child" ? "adopted_child" : "biological_child";
      } else if (
        newRelDirection === "step_parent" ||
        newRelDirection === "step_child"
      ) {
        type = "step_parent";
      } else if (newRelDirection === "sibling") {
        type = "sibling";
      } else if (newRelDirection === "half_sibling") {
        type = "half_sibling";
      } else if (
        newRelDirection === "godparent" ||
        newRelDirection === "godchild"
      ) {
        type = "godparent";
      }

      const response = await apiClient.post("/api/v1/relationships", {
        person_a: personA,
        person_b: personB,
        type: type,
        note: newRelNote ? newRelNote : null,
        ...(type === "marriage" ? { marriage_order: newRelMarriageOrder } : {}),
      });

      if (response.error) {
        setError(t("relationships.addFailed", { reason: readableError(response.error, tCommon("tryAgain")) }));
        setTimeout(() => setError(null), 5000);
        return;
      }

      setIsAdding(false);
      setSearchTerm("");
      setSelectedTargetId(null);
      setNewRelNote("");
      setNewRelMarriageOrder(1);
      fetchRelationships();
      router.refresh();
    } catch (err: unknown) {
      const e = err as Error;
      setError(t("relationships.addFailed", { reason: readableError(e, tCommon("tryAgain")) }));
      setTimeout(() => setError(null), 5000);
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkAdd = async () => {
    const validChildren = bulkChildren.filter((c) => c.name.trim() !== "");
    if (validChildren.length === 0) {
      setError(t("relationships.childNameRequired"));
      setTimeout(() => setError(null), 5000);
      return;
    }

    setProcessing(true);
    setError(null);
    let successCount = 0;

    try {
      for (let i = 0; i < validChildren.length; i++) {
        const child = validChildren[i];

        // 1. Create Person (auto-fill generation = parent + 1)
        const personResponse = await apiClient.post("/api/v1/persons", {
          full_name: child.name.trim(),
          gender: child.gender,
          birth_year: (() => {
            const y = Number(child.birthYear.trim());
            return child.birthYear.trim() !== "" && Number.isInteger(y) && y > 1000 && y <= new Date().getFullYear() ? y : undefined;
          })(),
          ...(personGeneration != null ? { generation: personGeneration + 1 } : {}),
        });

        if (personResponse.error) {
          console.error("Error creating child:", child.name, personResponse.error);
          continue;
        }

        const newChildId = (personResponse.data as any)?.person?.id;
        if (!newChildId) continue;

        // 2. Create Relationship to Main Person
        await apiClient.post("/api/v1/relationships", {
          person_a: personId,
          person_b: newChildId,
          type: "biological_child",
        });

        // 3. Create Relationship to Spouse if selected
        if (selectedSpouseId && selectedSpouseId !== "unknown") {
          await apiClient.post("/api/v1/relationships", {
            person_a: selectedSpouseId,
            person_b: newChildId,
            type: "biological_child",
          });
        }

        successCount++;
      }

      if (successCount === validChildren.length) {
        setIsAddingBulk(false);
        setBulkChildren([
          { name: "", gender: "male", birthYear: "", isProcessing: false },
        ]);
        setSelectedSpouseId("");
        fetchRelationships();
        router.refresh();
      } else {
        setError(
          t("relationships.bulkPartial", { saved: successCount, total: validChildren.length }),
        );
        setTimeout(() => setError(null), 5000);
        fetchRelationships();
        router.refresh();
      }
    } catch (err: unknown) {
      const e = err as Error;
      setError(t("relationships.bulkAddFailed", { reason: readableError(e, tCommon("tryAgain")) }));
      setTimeout(() => setError(null), 5000);
    } finally {
      setProcessing(false);
    }
  };

  /** A child who has a record already, here or brought from another family. */
  const addKnownChild = async (childId: string) => {
    setProcessing(true);
    setError(null);
    const parents = [personId, ...(selectedSpouseId && selectedSpouseId !== "unknown" ? [selectedSpouseId] : [])];
    for (const parent of parents) {
      const response = await apiClient.post("/api/v1/relationships", { person_a: parent, person_b: childId, type: "biological_child" });
      if (response.error) {
        setError(t("relationships.addFailed", { reason: readableError(response.error, tCommon("tryAgain")) }));
        break;
      }
    }
    setProcessing(false);
    fetchRelationships();
    router.refresh();
  };

  const handleQuickAddSpouse = async () => {
    if (spouseMode === "existing") {
      // Link existing person as spouse
      if (!selectedExistingSpouseId) {
        setError(t("relationships.spouseNameRequired"));
        setTimeout(() => setError(null), 5000);
        return;
      }
      setProcessing(true);
      setError(null);
      try {
        const relResponse = await apiClient.post("/api/v1/relationships", {
          person_a: personId,
          person_b: selectedExistingSpouseId,
          type: "marriage",
          note: newSpouseNote.trim() || null,
          marriage_order: newSpouseMarriageOrder,
          marriage_start_year: newSpouseMarriageStartYear ? parseInt(newSpouseMarriageStartYear) : null,
          marriage_end_year: newSpouseMarriageEndYear ? parseInt(newSpouseMarriageEndYear) : null,
        });
        if (relResponse.error) {
          setError(t("relationships.spouseAddFailed", { reason: readableError(relResponse.error, tCommon("tryAgain")) }));
          setTimeout(() => setError(null), 5000);
          return;
        }
        resetSpouseForm();
        fetchRelationships();
        router.refresh();
      } catch (err: unknown) {
        const e = err as Error;
        setError(t("relationships.spouseAddFailed", { reason: readableError(e, tCommon("tryAgain")) }));
        setTimeout(() => setError(null), 5000);
      } finally {
        setProcessing(false);
      }
      return;
    }

    // Create new person as spouse
    if (!newSpouseName.trim()) {
      setError(t("relationships.spouseNameRequired"));
      setTimeout(() => setError(null), 5000);
      return;
    }

    setProcessing(true);
    setError(null);
    try {
      const newSpouseGender =
        personGender === "male"
          ? "female"
          : personGender === "female"
            ? "male"
            : "female";

      // 1. Create Person
      const personResponse = await apiClient.post("/api/v1/persons", {
        full_name: newSpouseName.trim(),
        gender: newSpouseGender,
        birth_year: newSpouseBirthYear.trim() !== "" ? parseInt(newSpouseBirthYear) : undefined,
      });

      if (personResponse.error) {
        setError(t("relationships.spouseAddFailed", { reason: readableError(personResponse.error, tCommon("tryAgain")) }));
        setTimeout(() => setError(null), 5000);
        return;
      }

      const newSpouseId = (personResponse.data as any)?.person?.id;
      if (!newSpouseId) {
        setError(t("relationships.spouseIdMissing"));
        return;
      }

      // 2. Create Marriage Relationship
      const relResponse = await apiClient.post("/api/v1/relationships", {
        person_a: personId,
        person_b: newSpouseId,
        type: "marriage",
        note: newSpouseNote.trim() || null,
        marriage_order: newSpouseMarriageOrder,
        marriage_start_year: newSpouseMarriageStartYear ? parseInt(newSpouseMarriageStartYear) : null,
        marriage_end_year: newSpouseMarriageEndYear ? parseInt(newSpouseMarriageEndYear) : null,
      });

      if (relResponse.error) {
        setError(t("relationships.spouseAddFailed", { reason: readableError(relResponse.error, tCommon("tryAgain")) }));
        setTimeout(() => setError(null), 5000);
        return;
      }

      resetSpouseForm();
      fetchRelationships();
      router.refresh();
    } catch (err: unknown) {
      const e = err as Error;
      setError(t("relationships.spouseAddFailed", { reason: readableError(e, tCommon("tryAgain")) }));
      setTimeout(() => setError(null), 5000);
    } finally {
      setProcessing(false);
    }
  };

  const resetSpouseForm = () => {
    setIsAddingSpouse(false);
    setSpouseMode("new");
    setNewSpouseName("");
    setNewSpouseBirthYear("");
    setNewSpouseNote("");
    setNewSpouseMarriageOrder(1);
    setNewSpouseMarriageStartYear("");
    setNewSpouseMarriageEndYear("");
    setSpouseSearchTerm("");
    setSpouseSearchResults([]);
    setSelectedExistingSpouseId(null);
  };

  const handleDelete = async (relId: string) => {
    if (!confirm(t("deleteRelationshipConfirm"))) return;
    try {
      const response = await apiClient.delete(
        `/api/v1/relationships/${relId}`
      );

      if (response.error) {
        setError(t("relationships.deleteFailed", { reason: readableError(response.error, tCommon("tryAgain")) }));
        setTimeout(() => setError(null), 5000);
        return;
      }

      fetchRelationships();
      router.refresh();
    } catch (err: unknown) {
      const e = err as Error;
      setError(t("relationships.deleteFailed", { reason: readableError(e, tCommon("tryAgain")) }));
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleUpdateMarriageOrder = async (relId: string, newOrder: number) => {
    try {
      const response = await apiClient.patch(`/api/v1/relationships/${relId}`, {
        marriage_order: newOrder,
      });

      if (response.error) {
        throw new Error(typeof response.error === 'string' ? response.error : response.error.message || "Update failed");
      }

      // Refresh relationships to reflect the change
      await fetchRelationships();
    } catch (err: unknown) {
      const e = err as Error;
      setError(t("relationships.orderUpdateFailed", { reason: readableError(e, tCommon("tryAgain")) }));
      setTimeout(() => setError(null), 5000);
    }
  };

  const groupByType = (type: string) =>
    relationships
      .filter((r) => r.direction === type)
      .sort((a, b) => {
        if (type === "spouse") {
          const aOrder = a.marriage_order ?? Infinity;
          const bOrder = b.marriage_order ?? Infinity;
          return aOrder - bOrder;
        }
        const yearA = a.targetPerson.birth_year;
        const yearB = b.targetPerson.birth_year;
        if (yearA == null && yearB == null) return 0;
        if (yearA == null) return 1;
        if (yearB == null) return -1;
        return yearA - yearB;
      });

  if (loading)
    return (
      <div className="text-stone-500 text-sm dark:text-stone-400">
        {t("relationshipLoading")}
      </div>
    );

  return (
    <div className="space-y-6">
      {/* List Sections */}
      {[
        "parent",
        "step_parent",
        "spouse",
        "child",
        "step_child",
        "child_in_law",
        "sibling",
        "half_sibling",
        "godparent",
        "godchild",
      ].map((group) => {
        const items = groupByType(group);
        let title = "";
        if (group === "parent") title = t("relationships.groups.parent");
        if (group === "step_parent") title = t("relationships.groups.stepParent");
        if (group === "spouse") title = t("relationships.groups.spouse");
        if (group === "child") title = t("relationships.groups.child");
        if (group === "step_child") title = t("relationships.groups.stepChild");
        if (group === "child_in_law") title = t("relationships.groups.childInLaw");
        if (group === "sibling") title = t("relationships.groups.sibling");
        if (group === "half_sibling") title = t("relationships.groups.halfSibling");
        if (group === "godparent") title = t("relationships.groups.godparent");
        if (group === "godchild") title = t("relationships.groups.godchild");

        if (items.length === 0 && !isAdmin) return null; // Hide empty sections for members? Or show empty state?

        // Special handling for "child" group - use drag-and-drop reorder
        if (group === "child" && items.length >= 2) {
          const children = items.map((rel) => rel.targetPerson);
          return (
            <div key={group} className="border-b border-stone-100 pb-4 last:border-0 dark:border-stone-700">
              <h4 className="font-bold text-stone-700 dark:text-stone-300 mb-3 flex justify-between items-center text-sm uppercase tracking-wide">
                {title}
              </h4>
              <ChildReorderList parentId={personId} items={children} />
            </div>
          );
        }

        return (
          <div
            key={group}
            className="border-b border-stone-100 pb-4 last:border-0 dark:border-stone-700"
          >
            <h4 className="font-bold text-stone-700 dark:text-stone-300 mb-3 flex justify-between items-center text-sm uppercase tracking-wide">
              {title}
            </h4>
            {items.length > 0 ? (
              <ul className="space-y-3">
                {items.map((rel) => (
                  <li
                    key={rel.id}
                    className="flex items-center justify-between group"
                  >
                    <button
                      onClick={() => handlePersonClick(rel.targetPerson.id)}
                      className="flex items-center gap-3 hover:bg-stone-100 dark:hover:bg-stone-700 p-2.5 -mx-2.5 rounded-xl transition-all duration-200 flex-1 text-left"
                    >
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center text-xs text-white overflow-hidden
                            ${rel.targetPerson.gender === "male" ? "bg-sky-700" : rel.targetPerson.gender === "female" ? "bg-rose-700" : "bg-stone-500"}`}
                      >
                        {rel.targetPerson.avatar_url ? (
                          <Image
                            unoptimized
                            src={rel.targetPerson.avatar_url}
                            alt={rel.targetPerson.full_name}
                            className="h-full w-full object-cover"
                            width={32}
                            height={32}
                          />
                        ) : (
                          <DefaultAvatar gender={rel.targetPerson.gender} />
                        )}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-stone-900 dark:text-stone-100 font-medium text-sm">
                          {rel.targetPerson.full_name}
                        </span>
                        {rel.direction === "spouse" && rel.marriage_order != null && (
                          <span className="text-xs text-rose-500 font-medium mt-0.5">
                            {t("relationships.marriageOrder", { order: rel.marriage_order })}
                          </span>
                        )}
                        {rel.note && (
                          <span className="text-xs text-amber-600 font-medium italic mt-0.5 dark:text-amber-400">
                            ({rel.note})
                          </span>
                        )}
                        {rel.type === "adopted_child" && (
                          <span className="text-xs text-stone-500 dark:text-stone-400 italic mt-0.5">
                            ({t("relationships.adoptedChild")})
                          </span>
                        )}
                      </div>
                    </button>
                    {canEdit && rel.direction !== "child_in_law" && (
                      <div className="flex items-center gap-1 ml-2">
                        {rel.direction === "spouse" && (
                          <select
                            value={rel.marriage_order ?? 1}
                            onChange={(e) => handleUpdateMarriageOrder(rel.id, parseInt(e.target.value))}
                            className="text-xs text-rose-600 border border-rose-200 rounded px-1 py-1 bg-white dark:bg-stone-800 cursor-pointer dark:text-rose-400 dark:border-rose-800"
                            title={t("relationships.marriageOrderLabel")}
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {t("relationships.marriageOrderOption", { order: n })}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          onClick={() => handleDelete(rel.id)}
                          className="text-stone-300 hover:text-rose-500 hover:bg-rose-50 p-2 sm:p-2.5 rounded-lg transition-colors flex items-center justify-center dark:hover:bg-rose-900/30"
                          title={t("relationships.delete")}
                          aria-label={t("relationships.delete")}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                            <line x1="10" x2="10" y1="11" y2="17" />
                            <line x1="14" x2="14" y1="11" y2="17" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-stone-500 dark:text-stone-400 italic">
                {t("relationshipEmpty")}
              </p>
            )}
          </div>
        );
      })}

      {/* Add Button (Admin) */}
      {canEdit && !isAdding && !isAddingBulk && !isAddingSpouse && (
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <button
            onClick={() => setIsAdding(true)}
            className="flex-1 py-3 border-2 border-dashed border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-800/50 hover:bg-stone-50 dark:hover:bg-stone-700/50 rounded-xl sm:rounded-2xl text-stone-500 dark:text-stone-400 font-medium text-sm hover:border-teal-400 hover:text-teal-700 transition-all duration-200 dark:hover:text-teal-300"
          >
            + {t("addRelationship")}
          </button>

          <button
            onClick={() => setIsAddingBulk(true)}
            className="flex-1 py-3 border-2 border-dashed border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-800/50 hover:bg-stone-50 dark:hover:bg-stone-700/50 rounded-xl sm:rounded-2xl text-stone-500 dark:text-stone-400 font-medium text-sm hover:border-sky-400 hover:text-sky-700 transition-all duration-200 dark:hover:text-sky-300"
          >
            + {t("addChild")}
          </button>

          <button
            onClick={() => setIsAddingSpouse(true)}
            className="flex-1 py-3 border-2 border-dashed border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-800/50 hover:bg-stone-50 dark:hover:bg-stone-700/50 rounded-xl sm:rounded-2xl text-stone-500 dark:text-stone-400 font-medium text-sm hover:border-rose-400 hover:text-rose-700 transition-all duration-200 dark:hover:text-rose-300"
          >
            + {t("addSpouse")}
          </button>
        </div>
      )}

      {error && !isAddingSpouse && (
        <div className="mt-4 text-sm text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-100 flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-2 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
          <div className="flex items-center gap-2">
            <svg
              className="w-5 h-5 shrink-0 text-rose-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <span>{error}</span>
          </div>
          <button
            onClick={() => setError(null)}
            className="text-rose-400 hover:text-rose-600 transition-colors p-1 dark:hover:text-rose-400"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      )}

      {/* Add Form (Admin) */}
      {canEdit && isAdding && (
        <div className="mt-4 bg-stone-50/50 dark:bg-stone-800/50 p-4 sm:p-5 rounded-xl border border-stone-200 dark:border-stone-700 shadow-sm">
          <h4 className="font-bold text-stone-800 dark:text-stone-200 mb-3 text-sm">
            {t("relationships.addNew")}
          </h4>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                {t("relationships.note")}
              </label>
              <input
                type="text"
                placeholder={t("relationships.notePlaceholder")}
                value={newRelNote}
                onChange={(e) => setNewRelNote(e.target.value)}
                className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 p-2 sm:p-2.5 border mb-3 transition-colors dark:border-stone-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                {t("relationships.type")}
              </label>
              <div className="flex gap-2">
                <select
                  value={newRelDirection}
                  onChange={(e) =>
                    setNewRelDirection(
                      e.target.value as
                        | "parent"
                        | "child"
                        | "spouse"
                        | "step_parent"
                        | "step_child"
                        | "sibling"
                        | "half_sibling"
                        | "godparent"
                        | "godchild",
                    )
                  }
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
                >
                  <optgroup label={t("relationships.primaryGroup")}>
                    <option value="parent">{t("relationships.direction.parent")}</option>
                    <option value="spouse">{t("relationships.direction.spouse")}</option>
                    <option value="child">{t("relationships.direction.child")}</option>
                  </optgroup>
                  <optgroup label={t("relationships.otherGroup")}>
                    <option value="step_parent">
                      {t("relationships.direction.stepParent")}
                    </option>
                    <option value="step_child">
                      {t("relationships.direction.stepChild")}
                    </option>
                    <option value="sibling">
                      {t("relationships.direction.sibling")}
                    </option>
                    <option value="half_sibling">
                      {t("relationships.direction.halfSibling")}
                    </option>
                    <option value="godparent">
                      {t("relationships.direction.godparent")}
                    </option>
                    <option value="godchild">
                      {t("relationships.direction.godchild")}
                    </option>
                  </optgroup>
                </select>
              </div>
            </div>

            {/* Child Type Sub-selection */}
            {(newRelDirection === "child" || newRelDirection === "parent") && (
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                  {t("relationships.details")}
                </label>
                <select
                  value={newRelType}
                  onChange={(e) =>
                    setNewRelType(e.target.value as RelationshipType)
                  }
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
                >
                  <option value="biological_child">{t("relationships.biologicalChild")}</option>
                  <option value="adopted_child">{t("relationships.adoptedChild")}</option>
                </select>
              </div>
            )}

            {/* Marriage order sub-selection — only for spouse direction */}
            {newRelDirection === "spouse" && (
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                  {t("relationships.marriageOrderLabel")}
                </label>
                <select
                  value={newRelMarriageOrder}
                  onChange={(e) => setNewRelMarriageOrder(parseInt(e.target.value))}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {t("relationships.marriageOrderOption", { order: n })}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-stone-500 dark:text-stone-400 italic mt-1">
                  {t("relationships.marriageOrderHelp")}
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                {t("relationships.findRelative")}
              </label>
              <input
                type="text"
                placeholder={t("relationships.findRelativePlaceholder")}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setSelectedTargetId(null);
                }}
                className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-teal-500 focus:ring-teal-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
              />
              {/* Search Results Dropdown */}
              {(searchResults.length > 0 ||
                (searchTerm.length === 0 &&
                  !selectedTargetId &&
                  recentMembers.length > 0)) && (
                <div className="mt-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md shadow-lg max-h-[250px] overflow-y-auto">
                  <div className="px-3 py-1.5 bg-stone-100 dark:bg-stone-700 text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide border-b border-stone-200 dark:border-stone-700 sticky top-0 z-10">
                    {searchResults.length > 0
                      ? t("relationships.searchResults")
                      : t("relationships.recentMembers")}
                  </div>
                  {(searchResults.length > 0
                    ? searchResults
                    : recentMembers
                  ).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedTargetId(p.id);
                        setSearchTerm(p.full_name);
                        setSearchResults([]);
                      }}
                      className="px-3 py-2 hover:bg-teal-50 text-sm flex items-center justify-between border-b border-stone-100 last:border-0 dark:hover:bg-teal-900/30 dark:border-stone-700"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex items-center justify-center text-[8px] font-bold size-3 rounded-full text-white shrink-0
                               ${
                                 p.gender === "male"
                                   ? "bg-sky-500"
                                   : p.gender === "female"
                                     ? "bg-rose-500"
                                     : "bg-stone-400"
                               }`}
                        >
                          <GenderSign gender={p.gender} className="size-3.5" />
                        </span>
                        <span className="font-medium text-stone-800 dark:text-stone-100">
                          {p.full_name}
                        </span>
                      </div>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {formatDisplayDate(
                          p.birth_year,
                          p.birth_month,
                          p.birth_day,
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
             <Elsewhere query={selectedTargetId ? "" : searchTerm} excludeIds={[personId]} onFound={(person) => { setSelectedTargetId(person.id); setSearchTerm(person.full_name); }} />
              {selectedTargetId && (
                <p className="text-xs text-emerald-600 mt-1 dark:text-emerald-400">
                  {t("relationships.selected", { name: searchTerm })}
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleAddRelationship}
                disabled={!selectedTargetId || processing}
                className="flex-1 bg-teal-600 text-white py-2 sm:py-2.5 rounded-md sm:rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
              >
                {processing ? t("saving") : t("relationships.save")}
              </button>
              <button
                onClick={() => {
                  setIsAdding(false);
                  setSelectedTargetId(null);
                  setSearchTerm("");
                  setNewRelNote("");
                  setNewRelMarriageOrder(1);
                }}
                className="px-4 py-2 sm:py-2.5 bg-white dark:bg-stone-800 border border-stone-300 text-stone-700 dark:text-stone-200 rounded-md sm:rounded-lg text-sm hover:bg-stone-50 transition-colors dark:border-stone-600 dark:hover:bg-stone-700"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Add Children Form (Admin) */}
      {canEdit && isAddingBulk && (
        <div className="mt-4 bg-sky-50/50 p-4 sm:p-5 rounded-xl border border-sky-200 shadow-sm dark:bg-sky-900/30 dark:border-sky-800">
          <h4 className="font-bold text-sky-800 mb-3 text-sm dark:text-sky-300">
            {t("relationships.quickAddChildren")}
          </h4>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                {t("relationships.otherParent")}
              </label>
              <select
                value={selectedSpouseId}
                onChange={(e) => setSelectedSpouseId(e.target.value)}
                className="flex-1 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-sky-500 focus:ring-sky-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
              >
                <option value="unknown">
                  {t("relationships.unknownOtherParent")}
                </option>
                {groupByType("spouse").map((rel) => (
                  <option key={rel.id} value={rel.targetPerson.id}>
                    {rel.targetPerson.full_name}{" "}
                    {rel.note ? `(${rel.note})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <PersonSearchField
              label={t("relationships.knownChild")}
              value={null}
              onChange={(person) => person && !processing && addKnownChild(person.id)}
              excludeIds={[personId, ...relationships.map(({ targetPerson }) => targetPerson.id)]}
            />
            {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
                {t("relationships.childrenList")}
              </label>
              {bulkChildren.map((child, index) => (
                <div key={index} className="flex gap-2 items-center">
                  <span className="text-stone-500 dark:text-stone-400 text-xs w-4">
                    {index + 1}.
                  </span>
                  <input
                    type="text"
                    placeholder={t("enterFullName")}
                    value={child.name}
                    onChange={(e) => {
                      const newBulk = [...bulkChildren];
                      newBulk[index].name = e.target.value;
                      setBulkChildren(newBulk);
                    }}
                    className="flex-2 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 text-sm rounded-md border-stone-300 shadow-sm focus:border-sky-500 focus:ring-sky-500 p-2 border dark:border-stone-600"
                  />
                  <select
                    value={child.gender}
                    onChange={(e) => {
                      const newBulk = [...bulkChildren];
                      newBulk[index].gender = e.target.value as
                        | "male"
                        | "female"
                        | "other";
                      setBulkChildren(newBulk);
                    }}
                    className="flex-1 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm rounded-md border-stone-300 shadow-sm focus:border-sky-500 focus:ring-sky-500 p-2 border dark:border-stone-600"
                  >
                    <option value="male">{t("search.male")}</option>
                    <option value="female">{t("search.female")}</option>
                    <option value="other">{t("search.other")}</option>
                  </select>
                  <input
                    type="number"
                    placeholder={t("search.birthYear")}
                    value={child.birthYear}
                    onChange={(e) => {
                      const newBulk = [...bulkChildren];
                      newBulk[index].birthYear = e.target.value;
                      setBulkChildren(newBulk);
                    }}
                    className="flex-1 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 text-sm rounded-md border-stone-300 shadow-sm focus:border-sky-500 focus:ring-sky-500 p-2 border w-24 dark:border-stone-600"
                  />
                  <button
                    onClick={() => {
                      const newBulk = bulkChildren.filter(
                        (_, i) => i !== index,
                      );
                      // Always keep at least one row
                      if (newBulk.length === 0) {
                        newBulk.push({
                          name: "",
                          gender: "male",
                          birthYear: "",
                          isProcessing: false,
                        });
                      }
                      setBulkChildren(newBulk);
                    }}
                    className="text-stone-500 dark:text-stone-400 hover:text-rose-500 p-2"
                  >
                    <X weight="bold" className="size-4" />
                  </button>
                </div>
              ))}

              <button
                onClick={() => {
                  setBulkChildren([
                    ...bulkChildren,
                    {
                      name: "",
                      gender: "male",
                      birthYear: "",
                      isProcessing: false,
                    },
                  ]);
                }}
                className="text-sky-600 text-xs font-semibold hover:text-sky-800 mt-2 px-6 dark:text-sky-400 dark:hover:text-sky-300"
              >
                + {t("relationships.addRow")}
              </button>
            </div>

            <div className="flex gap-2 pt-4 border-t border-stone-200 dark:border-stone-700">
              <button
                onClick={handleBulkAdd}
                disabled={
                  processing || bulkChildren.every((c) => c.name.trim() === "")
                }
                className="flex-1 bg-sky-600 text-white py-2 sm:py-2.5 rounded-md sm:rounded-lg text-sm font-medium hover:bg-sky-700 disabled:opacity-50 transition-colors"
              >
                {processing ? t("saving") : t("relationships.saveAll")}
              </button>
              <button
                onClick={() => {
                  setIsAddingBulk(false);
                  setBulkChildren([
                    {
                      name: "",
                      gender: "male",
                      birthYear: "",
                      isProcessing: false,
                    },
                  ]);
                  setSelectedSpouseId("");
                }}
                className="px-4 py-2 sm:py-2.5 bg-white dark:bg-stone-800 border border-stone-300 text-stone-700 dark:text-stone-200 rounded-md sm:rounded-lg text-sm hover:bg-stone-50 transition-colors dark:border-stone-600 dark:hover:bg-stone-700"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Spouse Form (Admin) */}
      {canEdit && isAddingSpouse && (
        <div className="mt-4 bg-rose-50/50 p-4 sm:p-5 rounded-xl border border-rose-200 shadow-sm dark:bg-rose-900/30 dark:border-rose-800">
          <h4 className="font-bold text-rose-800 mb-3 text-sm dark:text-rose-300">
            {t("relationships.quickAddSpouse")}
          </h4>

          <div className="space-y-3">
            {/* Mode toggle: create new person OR link existing family member */}
            <div className="flex gap-2 p-1 bg-rose-100/50 rounded-lg dark:bg-rose-900/40">
              <button
                onClick={() => setSpouseMode("new")}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${spouseMode === "new" ? "bg-white dark:bg-stone-800 text-rose-700 shadow-sm dark:text-rose-300" : "text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400"}`}
              >
                {t("relationships.spouseModeNew")}
              </button>
              <button
                onClick={() => setSpouseMode("existing")}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${spouseMode === "existing" ? "bg-white dark:bg-stone-800 text-rose-700 shadow-sm dark:text-rose-300" : "text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400"}`}
              >
                {t("relationships.spouseModeExisting")}
              </button>
            </div>

            {spouseMode === "new" ? (
              <div>
                <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">
                  {t("relationships.fullNameRequired")}
                </label>
                <input
                  type="text"
                  placeholder={t("enterFullName")}
                  value={newSpouseName}
                  onChange={(e) => setNewSpouseName(e.target.value)}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">
                  {t("relationships.findRelative")}
                </label>
                <input
                  type="text"
                  placeholder={t("relationships.findRelativePlaceholder")}
                  value={spouseSearchTerm}
                  onChange={(e) => {
                    setSpouseSearchTerm(e.target.value);
                    setSelectedExistingSpouseId(null);
                  }}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
                />
                {spouseSearchResults.length > 0 && (
                  <div className="mt-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md shadow-lg max-h-[200px] overflow-y-auto">
                    {spouseSearchResults.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedExistingSpouseId(p.id);
                          setSpouseSearchTerm(p.full_name);
                          setSpouseSearchResults([]);
                        }}
                        className={`px-3 py-2 hover:bg-rose-50 text-sm flex items-center justify-between border-b border-stone-100 last:border-0 w-full text-left dark:hover:bg-rose-900/30 dark:border-stone-700 ${selectedExistingSpouseId === p.id ? "bg-rose-50 dark:bg-rose-900/30" : ""}`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex items-center justify-center text-[8px] font-bold size-3 rounded-full text-white shrink-0 ${
                              p.gender === "male"
                                ? "bg-sky-500"
                                : p.gender === "female"
                                  ? "bg-rose-500"
                                  : "bg-stone-400"
                            }`}
                          >
                            <GenderSign gender={p.gender} className="size-3.5" />
                          </span>
                          <span className="font-medium text-stone-800 dark:text-stone-100">{p.full_name}</span>
                        </div>
                        <span className="text-xs text-stone-500 dark:text-stone-400">
                          {formatDisplayDate(p.birth_year, p.birth_month, p.birth_day)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <Elsewhere query={selectedExistingSpouseId ? "" : spouseSearchTerm} excludeIds={[personId]} onFound={(person) => { setSelectedExistingSpouseId(person.id); setSpouseSearchTerm(person.full_name); }} />
                {selectedExistingSpouseId && (
                  <p className="text-xs text-emerald-600 mt-1 dark:text-emerald-400">
                    {t("relationships.selected", { name: spouseSearchTerm })}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">
                {t("relationships.birthYearOptional")}
              </label>
              <input
                type="number"
                placeholder={t("relationships.birthYearExample")}
                value={newSpouseBirthYear}
                onChange={(e) => setNewSpouseBirthYear(e.target.value)}
                className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">
                {t("relationships.spouseNote")}
              </label>
              <input
                type="text"
                placeholder={t("relationships.optionalPlaceholder")}
                value={newSpouseNote}
                onChange={(e) => setNewSpouseNote(e.target.value)}
                className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md sm:rounded-lg border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 sm:p-2.5 border transition-colors dark:border-stone-600"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">{t("relationships.order")}</label>
                <select
                  value={newSpouseMarriageOrder}
                  onChange={(e) => setNewSpouseMarriageOrder(parseInt(e.target.value))}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 block w-full text-sm rounded-md border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 border transition-colors dark:border-stone-600"
                >
                  {[1,2,3,4,5].map(n => (
                    <option key={n} value={n}>{t("relationships.marriageOrderOption", { order: n })}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">{t("relationships.marriageStartYear")}</label>
                <input type="number" placeholder={t("relationships.marriageStartYearExample")}
                  value={newSpouseMarriageStartYear}
                  onChange={(e) => setNewSpouseMarriageStartYear(e.target.value)}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 border transition-colors dark:border-stone-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-rose-700 mb-1 dark:text-rose-300">{t("relationships.marriageEndYear")}</label>
                <input type="number" placeholder={t("relationships.ifApplicable")}
                  value={newSpouseMarriageEndYear}
                  onChange={(e) => setNewSpouseMarriageEndYear(e.target.value)}
                  className="bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full text-sm rounded-md border-stone-300 shadow-sm focus:border-rose-500 focus:ring-rose-500 p-2 border transition-colors dark:border-stone-600"
                />
              </div>
            </div>

            {spouseMode === "new" && (
              <p className="text-xs text-stone-500 italic mt-1 dark:text-stone-400">
                {t("relationships.autoAssignedGender", {
                  gender: personGender === "male" ? t("search.female") : personGender === "female" ? t("search.male") : t("search.female"),
                })}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleQuickAddSpouse}
                disabled={
                  processing ||
                  (spouseMode === "new"
                    ? !newSpouseName.trim()
                    : !selectedExistingSpouseId)
                }
                className="flex-1 bg-rose-600 text-white py-2 sm:py-2.5 rounded-md sm:rounded-lg text-sm font-medium hover:bg-rose-700 disabled:opacity-50 transition-colors"
              >
                {processing ? t("saving") : t("relationships.save")}
              </button>
              <button
                onClick={resetSpouseForm}
                className="px-4 py-2 sm:py-2.5 bg-white dark:bg-stone-800 border border-stone-300 text-stone-700 dark:text-stone-200 rounded-md sm:rounded-lg text-sm hover:bg-stone-50 transition-colors dark:border-stone-600 dark:hover:bg-stone-700"
              >
                {t("cancel")}
              </button>
            </div>
            {error && (
              <div className="mt-2 text-sm text-rose-600 bg-rose-50 p-3 rounded-lg border border-rose-100 flex items-center gap-2 animate-in fade-in slide-in-from-top-1 dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
                <svg
                  className="w-4 h-4 shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                {error}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
