import "server-only";
import type { DatabaseAdapter } from "@/lib/db/types";
import { withGenerations } from "@/lib/tree/generations";
import { summarize, type BranchPerson, type BranchRow } from "./summary";

/** The branches of the family `db` is limited to, with what is counted for each. */
export async function readBranches(db: DatabaseAdapter) {
  const [branches, persons, links] = await Promise.all([
    db.from("branches").select("id, name, description, root_person_id, color, icon, display_order, created_at").order("display_order", { ascending: true }).order("created_at", { ascending: true }).execute(),
    db.from("persons").select("id, full_name, birth_year, gender, is_deceased, branch_id, generation").order("full_name", { ascending: true }).execute(),
    db.from("relationships").select("type, person_a, person_b").execute(),
  ]);
  const failed = branches.error || persons.error || links.error;
  if (failed) throw new Error(`Could not read the branches: ${failed}`);
  const relationships = (links.data ?? []) as Array<{ type: string; person_a: string; person_b: string }>;
  const people = withGenerations((persons.data ?? []) as Array<BranchPerson & { gender: "male" | "female" | "other" }>, relationships);
  return { ...summarize((branches.data ?? []) as BranchRow[], people, relationships), people };
}
