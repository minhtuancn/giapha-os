import { getDb } from "@/lib/db";
import { getFamilyBySlug, getFamilyMembership } from "@/utils/familyAuth";
import { getProfile, getUser } from "@/utils/auth/queries";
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

  const profile = await getProfile(user.id);

  const family = await getFamilyBySlug(slug);
  if (!family) redirect("/families");

  const membership = await getFamilyMembership(user.id, family.id);
  if (!membership) redirect("/families");

  const canEdit =
    membership.role === "owner" ||
    membership.role === "admin" ||
    membership.role === "editor";

  const db = getDb();

  // Fetch all branches for this family to get their IDs
  const { data: branches } = await db
    .from("branches")
    .select("id")
    .eq("family_id", family.id)
    .execute();
  const branchIds = branches?.map((b) => b.id) ?? [];

  // Fetch persons belonging to any of these branches, ordered by birth year
  const { data: persons, error: personsErr } = await db
    .from("persons")
    .select("*")
    .in("branch_id", branchIds)
    .order("birth_year", { ascending: true })
    .execute();

  if (personsErr) throw personsErr;

  // Fetch relationships that involve the persons in this family
  const personIds = persons?.map((p) => p.id) ?? [];
  const { data: relationships, error: relsErr } = await db
    .from("relationships")
    .select("*")
    .in("person_a", personIds)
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
      user={user}
      profile={profile}
      view={typeof view === "string" ? (view as "list" | "tree" | "mindmap" | "bubble") : "mindmap"}
    />
  );
}
