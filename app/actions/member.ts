"use server";

import { actionError } from "@/utils/actionError";
import { logAudit } from "@/utils/auditLog";
import { getPersonPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const author = async (familyId: string | null | undefined) => ({ userId: (await getUser())?.id, familyId });

export async function deleteMemberProfile(memberId: string) {
  const { canEdit } = await getPersonPermissions(memberId);
  const db = await getScopedDb();

  if (!canEdit) {
    return {
      error: await actionError("deleteMemberDenied"),
    };
  }

  // 2. Check for existing relationships
  const { data: relationships, error: relationshipError } = await db
    .from("relationships")
    .select("id")
    .or(`person_a.eq.${memberId},person_b.eq.${memberId}`)
    .limit(1)
    .execute();

  if (relationshipError) {
    console.error("Error checking relationships:", relationshipError);
    return { error: await actionError("checkRelationsFailed") };
  }

  if (relationships && relationships.length > 0) {
    return {
      error:
        await actionError("removeRelationsFirst"),
    };
  }

  // 3. Fetch person name before deleting for the audit log
  const { data: person } = await db
    .from("persons")
    .select("full_name, family_id")
    .eq("id", memberId)
    .single();

  // 4. Delete the member
  const deleteResult = await db
    .from("persons")
    .delete()
    .eq("id", memberId)
    .execute();

  if (deleteResult.error) {
    console.error("Error deleting person:", deleteResult.error);
    return { error: await actionError("deleteMemberFailed") };
  }

  // 5. Log the deletion
  await logAudit(await author(person?.family_id), {
    personId: memberId,
    personName: person?.full_name ?? undefined,
    action: "delete",
  });

  // 6. Revalidate and redirect
  revalidatePath("/dashboard/members");
  redirect("/dashboard/members");
}

export async function bulkDeleteMembers(memberIds: string[]): Promise<{
  deleted: string[];
  failed: Array<{ id: string; error: string }>;
}> {
  const db = await getScopedDb();

  const deleted: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const memberId of memberIds) {
    if (!(await getPersonPermissions(memberId)).isAdmin) {
      failed.push({ id: memberId, error: await actionError("bulkDeleteDenied") });
      continue;
    }

    const { data: relationships, error: relationshipError } = await db
      .from("relationships")
      .select("id")
      .or(`person_a.eq.${memberId},person_b.eq.${memberId}`)
      .limit(1)
      .execute();

    if (relationshipError) {
      failed.push({ id: memberId, error: await actionError("checkRelationsFailed") });
      continue;
    }

    if (relationships && relationships.length > 0) {
      failed.push({
        id: memberId,
        error: await actionError("hasRelations"),
      });
      continue;
    }

    const { data: person } = await db
      .from("persons")
      .select("full_name, family_id")
      .eq("id", memberId)
      .single();

    const deleteResult = await db
      .from("persons")
      .delete()
      .eq("id", memberId)
      .execute();

    if (deleteResult.error) {
      failed.push({ id: memberId, error: await actionError("deleteMemberFailed") });
      continue;
    }

    await logAudit(await author(person?.family_id), {
      personId: memberId,
      personName: person?.full_name ?? undefined,
      action: "delete",
    });

    deleted.push(memberId);
  }

  revalidatePath("/dashboard/members");

  return { deleted, failed };
}

/**
 * Automatically shift the generation (đời) of every descendant (children,
 * grandchildren...) when a member's generation is edited — feature learned from
 * homielab/giapha-os. personId: the edited person; generationDelta: new - old.
 */
export async function updateDescendantGenerationsAction(
  personId: string,
  generationDelta: number,
) {
  if (generationDelta === 0) return { success: true };

  const { canEdit } = await getPersonPermissions(personId);
  const db = await getScopedDb();

  if (!canEdit) {
    return { error: await actionError("editMemberDenied") };
  }

  // 1. Build children map (person_a is parent, person_b is child)
  const { data: relationships, error: relError } = await db
    .from("relationships")
    .select("person_a, person_b, type")
    .in("type", ["biological_child", "adopted_child", "parent_child"])
    .execute();

  if (relError) {
    console.error("Error fetching relationships:", relError);
    return { error: await actionError("loadRelationsFailed") };
  }

  const childrenMap = new Map<string, string[]>();
  (relationships ?? []).forEach((r) => {
    if (!childrenMap.has(r.person_a)) childrenMap.set(r.person_a, []);
    childrenMap.get(r.person_a)!.push(r.person_b);
  });

  // 2. Find all descendants using BFS
  const descendants = new Set<string>();
  const queue = [personId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const children = childrenMap.get(current) || [];
    for (const child of children) {
      if (!descendants.has(child)) {
        descendants.add(child);
        queue.push(child);
      }
    }
  }

  if (descendants.size === 0) return { success: true };
  const descendantIds = Array.from(descendants);

  // 3. Fetch current generations of descendants
  const { data: persons, error: personsError } = await db
    .from("persons")
    .select("id, generation")
    .in("id", descendantIds)
    .execute();

  if (personsError) {
    console.error("Error fetching persons:", personsError);
    return { error: await actionError("loadGenerationsFailed") };
  }

  // 4. Update each descendant's generation
  let hasError = false;
  for (const person of persons ?? []) {
    if (person.generation != null) {
      const newGen = Math.max(1, person.generation + generationDelta);
      const { error: updateError } = await db
        .from("persons")
        .update({ generation: newGen })
        .eq("id", person.id)
        .execute();

      if (updateError) {
        console.error(`Error updating person ${person.id}:`, updateError);
        hasError = true;
      }
    }
  }

  revalidatePath("/dashboard/members");
  revalidatePath("/f/[slug]/tree");

  if (hasError) {
    return { error: await actionError("updateGenerationsFailed") };
  }

  return { success: true, updatedCount: descendants.size };
}
