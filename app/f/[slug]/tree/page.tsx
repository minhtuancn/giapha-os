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
  const sp = await searchParams;
  const view = sp.view;
  const urlRootId = sp.rootId;
  const urlAvatar = sp.avatar;
  const urlMemberModalId = sp.memberModalId;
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

  // Fetch branches for this family so the tree can color/label per branch
  const { data: branches } = await db
    .from("branches")
    .select("id, name, description, root_person_id, color, icon")
    .eq("family_id", family.id)
    .execute();

  // Fetch all persons of this family, ordered by birth year.
  // NOTE: persons are filtered by family_id, NOT by branch_id — a family
  // can have members with no branch yet (branch_id NULL), and filtering by
  // branch would silently drop them (empty tree when the family has no
  // branches). The branch dimension is rendered per-person in the UI.
  const { data: persons, error: personsErr } = await db
    .from("persons")
    .select("*")
    .eq("family_id", family.id)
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
      familyId={family.id}
      persons={persons ?? []}
      relationships={relationships ?? []}
      branches={branches ?? []}
      defaultRootId={defaultRootId}
      canEdit={canEdit}
      user={user}
      profile={profile}
      view={typeof view === "string" ? (view as "list" | "tree" | "mindmap" | "bubble") : "mindmap"}
      urlRootId={typeof urlRootId === "string" ? urlRootId : null}
      urlAvatar={typeof urlAvatar === "string" ? urlAvatar : null}
      urlMemberModalId={typeof urlMemberModalId === "string" ? urlMemberModalId : null}
    />
  );
}
