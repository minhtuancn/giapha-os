"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { selectFamily } from "@/utils/family/selection";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import MemberDetailModal from "@/components/MemberDetailModal";
import ViewToggle from "@/components/ViewToggle";
import BatchPhotoUpload from "@/components/BatchPhotoUpload";
import DuplicateResultsModal from "@/components/DuplicateResultsModal";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { LinkSimple, ShieldWarning } from "@phosphor-icons/react";
import { missingLinks } from "@/lib/kinship/links";
import { useTranslations } from "next-intl";
import type { DuplicateCandidate } from "@/components/DuplicateResultsModal";

export default function FamilyTreePage() {
  const t = useTranslations("dashboardWorkflow");
  const tLink = useTranslations("linkRelatives");
  const searchParams = useSearchParams();
  const rootId = searchParams.get("rootId");
  const familySlug = searchParams.get("family");
  
  const [familyResolved, setFamilyResolved] = useState(!familySlug);
  const [loading, setLoading] = useState(true);
  const [reloadCount, setReloadCount] = useState(0);
  const reload = () => setReloadCount((count) => count + 1);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [_userPrefs, setUserPrefs] = useState<any>(null);
  const [finalRootId, setFinalRootId] = useState<string | undefined>();
  const [canEdit, setCanEdit] = useState(false);
  const [dupOpen, setDupOpen] = useState(false);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupResults, setDupResults] = useState<DuplicateCandidate[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // A reload keeps the list, and any open dialog, on screen
        if (reloadCount === 0) setLoading(true);
        setError(null);

        // ── Resolve family scope from ?family= param ──────────────────────
        if (familySlug && !familyResolved) {
          try {
            // Check if family param is already a UUID
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (uuidRegex.test(familySlug)) {
              selectFamily(familySlug);
            } else {
              const famRes = await apiClient.get("/api/v1/families");
              const famData = famRes.data as any;
              const found = famData?.families?.find((f: any) => f.slug === familySlug);
              if (found) {
                selectFamily(found.id);
              }
            }
          } catch (e) {
            console.error("Failed to resolve family scope:", e);
          }
          setFamilyResolved(true);
        }
        // ──────────────────────────────────────────────────────────────────

        const [personsRes, relsRes, branchesRes, meRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000&order_by=birth_year&order_direction=asc"),
          apiClient.get("/api/v1/relationships?limit=10000"),
          apiClient.get("/api/v1/branches?limit=1000&order_by=display_order"),
          apiClient.get("/api/v1/auth/me"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (relsRes.error) {
          throw new Error(relsRes.error.message || "Failed to fetch relationships");
        }
        if (branchesRes.error) {
          throw new Error(branchesRes.error.message || "Failed to fetch branches");
        }

        const personsList = (personsRes.data as any)?.persons || [];
        const relsList = (relsRes.data as any)?.relationships || [];
        const branchesList = (branchesRes.data as any)?.branches || [];

        const meData = meRes.data as any;
        const user = meData?.user;
        const preferences = meData?.preferences;

        setPersons(personsList);
        setRelationships(relsList);
        setBranches(branchesList);
        setUserPrefs(preferences);

        // Calculate finalRootId: URL param > user preference > linked person > tree root
        const personsMap = new Map();
        personsList.forEach((p: any) => personsMap.set(p.id, p));

        const childIds = new Set(
          relsList
            .filter(
              (r: any) => r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child",
            )
            .map((r: any) => r.person_b),
        );

        let finalId = rootId ?? preferences?.default_root_person_id ?? user?.linked_person_id ?? undefined;

        if (!finalId || !personsMap.has(finalId)) {
          const rootsFallback = personsList.filter((p: any) => !childIds.has(p.id));
          if (rootsFallback.length > 0) {
            finalId = rootsFallback[0].id;
          } else if (personsList.length > 0) {
            finalId = personsList[0].id;
          }
        }

        setFinalRootId(finalId);
        setCanEdit(Boolean(meData?.permissions?.canEdit));
      } catch (err) {
        console.error("Error fetching family tree data:", err);
        setError((err as Error).message || "Failed to load family tree");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootId, reloadCount]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3 dark:text-stone-400">{t("familyTree.loading")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 dark:bg-rose-900/30 dark:border-rose-800">
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm hover:bg-rose-700"
          >
            {t("tryAgain")}
          </button>
        </div>
      </div>
    );
  }

  const handleFindDuplicates = async () => {
    setDupLoading(true);
    try {
      const res = await apiClient.post("/api/v1/persons/find-duplicates", { threshold: 0.85 });
      if (res.error) {
        throw new Error(res.error.message || "Failed to find duplicates");
      }
      setDupResults(((res.data as any)?.candidates as DuplicateCandidate[]) || []);
      setDupOpen(true);
    } catch (err) {
      console.error(err);
      alert(t("familyTree.duplicateSearchError", { reason: (err as Error).message }));
    } finally {
      setDupLoading(false);
    }
  };

  const alone = canEdit ? missingLinks(persons, relationships).alone.length : 0;

  return (
    <DashboardProvider initialRootId={finalRootId}>
      <h1 className="px-4 pt-3 text-xl font-serif font-bold text-stone-800 no-export print:hidden dark:text-stone-100">{t("familyTree.pageTitle")}</h1>
      {alone > 0 && (
        <div className="no-export px-4 pt-3 print:hidden">
          <Link
            href="/dashboard/link-relatives"
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-base text-amber-950 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <span>{tLink("banner", { count: alone })}</span>
            <span className="inline-flex items-center gap-1.5 font-semibold underline">
              <LinkSimple className="size-5" aria-hidden="true" /> {tLink("bannerAction")}
            </span>
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2 px-4 py-2 no-export">
        <ViewToggle />
        <div className="flex items-center gap-2 flex-wrap justify-center">
          {canEdit && (
            <button
              onClick={handleFindDuplicates}
              disabled={dupLoading}
              className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-amber-200 text-amber-700 hover:bg-teal-50 disabled:opacity-50 transition-colors dark:border-amber-800 dark:text-amber-300 dark:hover:bg-teal-900/30"
            >
              <ShieldWarning weight="duotone" className="size-4" />
              {dupLoading ? t("familyTree.scanningDuplicates") : t("familyTree.findDuplicates")}
            </button>
          )}
          {canEdit && (
            <BatchPhotoUpload
              persons={persons.map((p: any) => ({ id: p.id, full_name: p.full_name, avatar_url: p.avatar_url }))}
              onUploaded={reload}
            />
          )}
        </div>
      </div>
      <DashboardViews
        onChanged={reload}
        persons={persons}
        relationships={relationships}
        branches={branches}
        canEdit={canEdit}
      />

      <MemberDetailModal onChanged={reload} />
      <DuplicateResultsModal
        open={dupOpen}
        onClose={() => setDupOpen(false)}
        candidates={dupResults}
      />
    </DashboardProvider>
  );
}
