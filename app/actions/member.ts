"use server";

import { getDb } from "@/lib/db";
import { logAudit } from "@/utils/auditLog";
import { getProfile } from "@/utils/auth/queries";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function deleteMemberProfile(memberId: string) {
  const profile = await getProfile();
  const db = getDb();

  if (profile?.role !== "admin" && profile?.role !== "editor") {
    return {
      error: "Từ chối truy cập. Chỉ Admin hoặc Editor mới có quyền xoá hồ sơ.",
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
    return { error: "Lỗi kiểm tra mối quan hệ gia đình." };
  }

  if (relationships && relationships.length > 0) {
    return {
      error:
        "Không thể xoá. Vui lòng xoá hết các mối quan hệ gia đình của người này trước.",
    };
  }

  // 3. Fetch person name before deleting for the audit log
  const { data: person } = await db
    .from("persons")
    .select("full_name")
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
    return { error: "Đã xảy ra lỗi khi xoá hồ sơ." };
  }

  // 5. Log the deletion
  await logAudit({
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
  const profile = await getProfile();
  const db = getDb();

  if (profile?.role !== "admin") {
    return {
      deleted: [],
      failed: memberIds.map((id) => ({ id, error: "Chỉ Admin mới có thể xoá thành viên." })),
    };
  }

  const deleted: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const memberId of memberIds) {
    const { data: relationships, error: relationshipError } = await db
      .from("relationships")
      .select("id")
      .or(`person_a.eq.${memberId},person_b.eq.${memberId}`)
      .limit(1)
      .execute();

    if (relationshipError) {
      failed.push({ id: memberId, error: "Lỗi kiểm tra mối quan hệ gia đình." });
      continue;
    }

    if (relationships && relationships.length > 0) {
      failed.push({
        id: memberId,
        error: "Có mối quan hệ gia đình, không thể xoá.",
      });
      continue;
    }

    const { data: person } = await db
      .from("persons")
      .select("full_name")
      .eq("id", memberId)
      .single();

    const deleteResult = await db
      .from("persons")
      .delete()
      .eq("id", memberId)
      .execute();

    if (deleteResult.error) {
      failed.push({ id: memberId, error: "Lỗi khi xoá hồ sơ." });
      continue;
    }

    await logAudit({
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

  const profile = await getProfile();
  const db = getDb();

  if (profile?.role !== "admin" && profile?.role !== "editor") {
    return { error: "Từ chối truy cập. Chỉ Admin hoặc Editor mới có quyền chỉnh sửa." };
  }

  // 1. Build children map (person_a is parent, person_b is child)
  const { data: relationships, error: relError } = await db
    .from("relationships")
    .select("person_a, person_b, type")
    .in("type", ["biological_child", "adopted_child", "parent_child"])
    .execute();

  if (relError) {
    console.error("Error fetching relationships:", relError);
    return { error: "Lỗi lấy danh sách quan hệ" };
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
    return { error: "Lỗi lấy thông tin thế hệ" };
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
    return { error: "Có lỗi xảy ra khi cập nhật một số thế hệ sau" };
  }

  return { success: true, updatedCount: descendants.size };
}
