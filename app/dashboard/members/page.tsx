"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { DashboardProvider } from "@/components/DashboardContext";
import DashboardViews from "@/components/DashboardViews";
import MemberDetailModal from "@/components/MemberDetailModal";
import ViewToggle from "@/components/ViewToggle";
import { useSearchParams } from "next/navigation";

interface PageProps {
  searchParams?: Promise<{ view?: string; rootId?: string }>;
}

export default function FamilyTreePage() {
  const searchParams = useSearchParams();
  const rootId = searchParams.get("rootId");
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [userPrefs, setUserPrefs] = useState<any>(null);
  const [finalRootId, setFinalRootId] = useState<string | undefined>();
  const [canEdit, setCanEdit] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [personsRes, relsRes, branchesRes, meRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000&order_by=birth_year&order_direction=asc"),
          apiClient.get("/api/v1/relationships?limit=10000"),
          apiClient.get("/api/v1/branches?limit=1000&order_by=display_order"),
          apiClient.get("/api/v1/me"),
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
        const profile = meData?.profile;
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
              (r: any) => r.type === "biological_child" || r.type === "adopted_child",
            )
            .map((r: any) => r.person_b),
        );

        let finalId = rootId ?? preferences?.default_root_person_id ?? profile?.linked_person_id ?? undefined;

        if (!finalId || !personsMap.has(finalId)) {
          const rootsFallback = personsList.filter((p: any) => !childIds.has(p.id));
          if (rootsFallback.length > 0) {
            finalId = rootsFallback[0].id;
          } else if (personsList.length > 0) {
            finalId = personsList[0].id;
          }
        }

        setFinalRootId(finalId);
        setCanEdit(profile?.role === "admin" || profile?.role === "editor");
      } catch (err) {
        console.error("Error fetching family tree data:", err);
        setError((err as Error).message || "Failed to load family tree");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [rootId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">Đang tải cây gia phả...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <DashboardProvider initialRootId={finalRootId}>
      <ViewToggle />
      <DashboardViews
        persons={persons}
        relationships={relationships}
        branches={branches}
        canEdit={canEdit}
      />

      <MemberDetailModal />
    </DashboardProvider>
  );
}
