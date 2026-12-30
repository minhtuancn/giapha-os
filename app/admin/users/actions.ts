// app/admin/users/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { approveUser as approve, changeUserRole, toggleUserStatus } from "@/app/actions/user";

// The same actions as /dashboard/users: they know who may change whom.
async function done(result: Promise<{ error?: string }>) {
  const { error } = await result;
  if (error) throw new Error(error);
  revalidatePath("/admin/users");
}

export async function approveUser(id: string) {
  await done(approve(id));
}

export async function setUserRole(id: string, role: "admin" | "editor" | "member") {
  await done(changeUserRole(id, role));
}

export async function blockUser(id: string) {
  await done(toggleUserStatus(id, false));
}

export async function unblockUser(id: string) {
  await done(toggleUserStatus(id, true));
}
