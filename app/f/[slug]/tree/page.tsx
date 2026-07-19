import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import DashboardTreeClient from "./DashboardTreeClient";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function FamilyTreePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { view } = await searchParams;
  const user = await getUser();
  if (!user) redirect("/login");

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  const canEdit =
    membership.role === "owner" ||
    membership.role === "admin" ||
    membership.role === "editor";

  const db = getDb();

  // Fetch persons for this family, ordered by birth year (earliest first)
  const { data: persons, error: personsErr } = await db
    .from("persons")
    .select("*")
    .eq("family_id", family.id)
    .order("birth_year", { ascending: true })
    .execute();

  if (personsErr) throw personsErr;

  // Fetch relationships for this family
  const { data: relationships, error: relsErr } = await db
    .from("relationships")
    .select("*")
    .eq("family_id", family.id)
    .execute();

  if (relsErr) throw relsErr;

  // Calculate default root: person with no parent (not person_b in any
  // parent_child relationship). Fallback to the first person.
  const childIds = new Set(
    (relationships ?? [])
      .filter((r) => r.type === "parent_child")
      .map((r) => r.person_b),
  );
  const roots = persons?.filter((p) => !childIds.has(p.id)) ?? [];
  const defaultRootId = roots[0]?.id ?? persons?.[0]?.id ?? null;

  return (
    <DashboardTreeClient
      slug={slug}
      familyName={family.name}
      persons={persons ?? []}
      relationships={relationships ?? []}
      defaultRootId={defaultRootId}
      canEdit={canEdit}
      view={typeof view === "string" ? (view as "list" | "tree" | "mindmap" | "bubble") : "mindmap"}
    />
  );
}
