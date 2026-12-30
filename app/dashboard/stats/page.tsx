"use client";

import PageFrame from "@/components/PageFrame";
import { PageFailed, PageLoading } from "@/components/PageState";
import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import FamilyStats from "@/components/FamilyStats";
import Link from "next/link";
import { BookOpenText } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { readableError } from "@/utils/readableError";

export default function StatsPage() {
  const t = useTranslations("stats");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persons, setPersons] = useState<any[]>([]);
  const [relationships, setRelationships] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [familyName, setFamilyName] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [personsRes, relsRes, familiesRes, branchesRes] = await Promise.all([
          apiClient.get("/api/v1/persons?limit=10000"),
          apiClient.get("/api/v1/relationships?limit=10000"),
          apiClient.get("/api/v1/families"),
          apiClient.get("/api/v1/branches"),
        ]);

        if (personsRes.error) {
          throw new Error(personsRes.error.message || "Failed to fetch persons");
        }
        if (relsRes.error) {
          throw new Error(relsRes.error.message || "Failed to fetch relationships");
        }

        const personsList = (personsRes.data as any)?.persons || [];
        const relsList = (relsRes.data as any)?.relationships || [];
        const families = ((familiesRes.data as any)?.families ?? []) as { id: string; name: string }[];
        const activeId = localStorage.getItem("current_family_id");
        const familyNameValue = (families.find((f) => f.id === activeId) ?? families[0])?.name ?? "";
        const branchesList = (branchesRes.data as any)?.branches || [];

        setPersons(personsList);
        setRelationships(relsList);
        setBranches(branchesList);
        setFamilyName(familyNameValue);
      } catch (err) {
        console.error("Error fetching stats data:", err);
        setError(readableError(err, t("loadFailed")));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [t]);

  if (loading) {
    return (
      <PageFrame title={t("title")} description={t("description")}>
        <PageLoading label={t("loading")} />
      </PageFrame>
    );
  }

  if (error) {
    return (
      <PageFrame title={t("title")} description={t("description")}>
        <PageFailed message={error} retry={t("retry")} />
      </PageFrame>
    );
  }

  return (
    <PageFrame
      title={t("title")}
      description={[familyName, t("description")].filter(Boolean).join(". ")}
      actions={
        <Link href="/dashboard/publish" className="btn min-h-11">
          <BookOpenText weight="duotone" className="size-5" aria-hidden="true" />
          {t("publish")}
        </Link>
      }
    >
        <FamilyStats
          persons={persons}
          relationships={relationships}
          branches={branches}
        />
    </PageFrame>
  );
}
