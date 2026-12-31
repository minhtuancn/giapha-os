import { sendProposal } from "@/app/actions/proposals";
import { upsertGraveRecord } from "@/app/dashboard/members/[id]/grave/actions";
import type { Done, Fields, LinkRole, Option, Proposal, Row, Who } from "@/lib/assistant/proposals";
import { apiClient } from "@/utils/api/client";

export type Saved = NonNullable<Done["person"]>;
/** Whom the user picked where a name was not enough, by proposal and place in it. */
export type Picks = Record<string, string>;

export const linkKey = (proposal: Proposal, place: number | "who" | "other") => `${proposal.id}:${place}`;
/** Where the user said that a new person is somebody already in the tree. */
export const sameKey = (proposal: Proposal) => `${proposal.id}:same`;
/** Which record of two the user keeps when they are made one. */
export const keepKey = (proposal: Proposal) => `${proposal.id}:keep`;
type Merge = Extract<Proposal, { kind: "merge" }>;
/** The record kept and the one that goes, as the user turned them. */
export const keptOf = (proposal: Merge, picks: Picks): { keep: Option; drop: Option } =>
  picks[keepKey(proposal)] === proposal.drop.id ? { keep: proposal.drop, drop: proposal.keep } : { keep: proposal.keep, drop: proposal.drop };

type Add = Extract<Proposal, { kind: "add" }>;
/** The person already in the tree that the user took a new one for, if any. */
export const sameAs = (proposal: Proposal, picks: Picks): Option | null => (proposal.kind === "add" ? (proposal.same.find(({ id }) => id === picks[sameKey(proposal)]) ?? null) : null);
/** What was told of a new person, as a correction of the one already there: the name and where they stand stay as they are. */
export const toldAbout = ({ person }: Add): Fields => Object.fromEntries(Object.entries(person).filter(([key, value]) => !["full_name", "gender", "generation", "branch_id", "is_in_law"].includes(key) && value !== undefined));

type Many = Extract<Proposal, { kind: "many" }>;
/** Everybody is chosen until the user leaves them out. */
export const leftOutKey = (proposal: Proposal, row: Row) => `${proposal.id}:without:${row.id}`;
export const chosenRows = (proposal: Many, picks: Picks) => proposal.rows.filter((row) => !picks[leftOutKey(proposal, row)]);

/** Who is meant: the choice of the user, the person just added, or the only one of that name. */
export function resolve(who: Who, picked: string | undefined, proposals: Proposal[]): Saved | null {
  const draft = who.draft && proposals.find(({ id }) => id === who.draft)?.done?.person;
  if (picked) return who.options.find(({ id }) => id === picked) ?? null;
  if (draft) return draft;
  return !who.draft && who.options.length === 1 ? who.options[0] : null;
}

/** Who has to be chosen or saved before this proposal can be. */
export function waitingFor(proposal: Proposal, picks: Picks, proposals: Proposal[]): string | null {
  if (proposal.kind === "event" || proposal.kind === "many" || proposal.kind === "unlink" || proposal.kind === "merge" || sameAs(proposal, picks)) return null;
  const people: Array<[Who, number | "who" | "other"]> =
    proposal.kind === "add"
      ? proposal.links.map((link, place) => [link, place])
      : proposal.kind === "link"
        ? [[proposal.who, "who"], [proposal.other, "other"]]
        : [[proposal.who, "who"]];
  for (const [who, place] of people) {
    // A relative nobody knows is left out of a new person; the rest is still worth saving.
    if (proposal.kind === "add" && !who.options.length && !stillComing(who, proposals)) continue;
    if (!resolve(who, picks[linkKey(proposal, place)], proposals)) return who.name;
  }
  return null;
}

/** True while the person named was proposed and neither saved nor set aside. */
export function stillComing(who: Who, proposals: Proposal[]): boolean {
  const draft = who.draft && proposals.find(({ id }) => id === who.draft);
  return Boolean(draft && !draft.done);
}

const STEP: Record<LinkRole, number> = { parent: 1, spouse: 0, child: -1 };

/** Everything about the new person, with their place in the tree from the first relative. */
export function newPerson(person: Fields, links: Array<{ role: LinkRole; person: Saved }>) {
  const near = links.find(({ person: other }) => other.generation != null);
  const generation = near ? near.person.generation! + STEP[near.role] : null;
  const of = (role: LinkRole) => links.filter((link) => link.role === role).map((link) => link.person.id);
  return {
    ...person,
    generation: generation && generation > 0 ? generation : null,
    branch_id: links.find(({ person: other }) => other.branch_id)?.person.branch_id ?? null,
    // Married into the family rather than born in it.
    is_in_law: links.length > 0 && links.every(({ role }) => role === "spouse"),
    ...(of("parent").length > 0 && { parent_ids: of("parent") }),
    ...(of("spouse").length > 0 && { spouse_id: of("spouse")[0] }),
    ...(of("child").length > 0 && { child_id: of("child")[0] }),
  };
}

type Result = Done | { error: string };

/** So many in a request that it does not run into the limit of a proxy. */
const AT_ONCE = 50;
type Correction = Pick<Row, "id" | "fields" | "before">;

async function correct(rows: Correction[]): Promise<{ saved: string[]; code?: string }> {
  const saved: string[] = [];
  for (let from = 0; from < rows.length; from += AT_ONCE) {
    const { data, error } = await apiClient.post<{ saved: string[]; changed: string[] }>("/api/v1/persons/corrections", { rows: rows.slice(from, from + AT_ONCE).map(({ id, fields, before }) => ({ id, fields, before })) });
    if (!data) return { saved, code: error?.code ?? "UNKNOWN" };
    saved.push(...data.saved);
  }
  return { saved };
}

async function saveMany(proposal: Many, picks: Picks): Promise<Result> {
  const rows = chosenRows(proposal, picks);
  if (!rows.length) return { person: null };
  const { saved, code } = await correct(rows);
  if (!saved.length) return { error: code ?? "CHANGED" };
  return { person: null, saved, ...(saved.length < rows.length && { left: rows.length - saved.length }) };
}

/** Puts back what the records said, except where somebody changed them again since. */
export async function undoMany(proposal: Many): Promise<Result> {
  const written = new Set(proposal.done?.saved);
  const rows = proposal.rows.filter(({ id }) => written.has(id)).map(({ id, fields, before }) => ({ id, fields: before, before: fields }));
  const { saved, code } = await correct(rows);
  if (!saved.length) return { error: code ?? "CHANGED" };
  return { person: null, saved: [...written], undone: true, ...(saved.length < rows.length && { left: rows.length - saved.length }) };
}

/** Writes a proposal through the same addresses as the forms, with the rights of the user. */
export async function saveProposal(proposal: Proposal, picks: Picks, proposals: Proposal[]): Promise<Result> {
  const chosen = (who: Who, place: number | "who" | "other") => resolve(who, picks[linkKey(proposal, place)], proposals);
  const failed = (code: string | undefined): Result => ({ error: code ?? "UNKNOWN" });

  const existing = sameAs(proposal, picks);
  if (proposal.kind === "add" && existing) {
    const fields = toldAbout(proposal);
    if (Object.keys(fields).length) {
      const response = await apiClient.patch(`/api/v1/persons/${existing.id}`, fields);
      if (response.error) return failed(response.error.code);
    }
    return { person: { id: existing.id, generation: existing.generation, branch_id: existing.branch_id } };
  }
  if (proposal.kind === "add") {
    const links = proposal.links.flatMap((link, place) => {
      const person = chosen(link, place);
      return person ? [{ role: link.role, person }] : [];
    });
    const response = await apiClient.post<{ person: Option }>("/api/v1/persons", newPerson(proposal.person, links));
    const person = response.data?.person;
    return person ? { person: { id: person.id, generation: person.generation, branch_id: person.branch_id } } : failed(response.error?.code);
  }
  if (proposal.kind === "many") return saveMany(proposal, picks);
  if (proposal.kind === "unlink") {
    const response = await apiClient.delete(`/api/v1/relationships/${proposal.linkId}`);
    return response.error ? failed(response.error.code) : { person: proposal.who };
  }
  if (proposal.kind === "event") {
    const response = await apiClient.post("/api/v1/events", proposal.event);
    return response.error ? failed(response.error.code) : { person: null, event: true };
  }
  if (proposal.kind === "merge") {
    const { keep, drop } = keptOf(proposal, picks);
    const response = await apiClient.post("/api/v1/persons/merge", { keep_id: keep.id, drop_id: drop.id });
    return response.error ? failed(response.error.code) : { person: { id: keep.id, generation: keep.generation, branch_id: keep.branch_id } };
  }
  const who = chosen(proposal.who, "who");
  if (!who) return failed("NOT_FOUND");
  if (proposal.kind === "change" && proposal.review) {
    const answer = await sendProposal(who.id, proposal.fields, "");
    return answer.ok ? { person: who } : failed(answer.error.toUpperCase());
  }
  if (proposal.kind === "change") {
    const response = await apiClient.patch(`/api/v1/persons/${who.id}`, proposal.fields);
    return response.error ? failed(response.error.code) : { person: who };
  }
  if (proposal.kind === "grave") {
    try {
      await upsertGraveRecord(who.id, proposal.grave);
      return { person: who };
    } catch {
      return failed("OTHER");
    }
  }
  const other = chosen(proposal.other, "other");
  if (!other) return failed("NOT_FOUND");
  const [person_a, person_b] = proposal.role === "parent" ? [other.id, who.id] : [who.id, other.id];
  const response = await apiClient.post("/api/v1/relationships", { person_a, person_b, type: proposal.role === "spouse" ? "marriage" : proposal.adopted ? "adopted_child" : "biological_child" });
  return response.error ? failed(response.error.code) : { person: who };
}
