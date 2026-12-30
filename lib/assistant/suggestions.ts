import { relativesOf } from "@/lib/kinship/links";
import { computeEvents } from "@/utils/eventHelpers";
import { isLiving } from "./family";
import { familyOf, type ToolContext } from "./tools";

/** Something worth asking now; the words are in `assistant.suggest`. */
export interface Suggestion {
  kind: "about" | "fill" | "memorial" | "parents" | "related" | "missing" | "days" | "numbers";
  name?: string;
  date?: string;
}
const SHOWN = 4;
const SOON = 45;

/** What this reader could ask on this page, from what the family has and lacks. */
export async function suggestionsFor(context: ToolContext): Promise<Suggestion[]> {
  const { persons, links } = await familyOf(context);
  const found: Suggestion[] = [];
  if (!persons.length) return context.canEdit ? [{ kind: "parents", name: "..." }] : [];
  const viewed = persons.find(({ id }) => id === context.viewing);
  if (viewed) {
    found.push({ kind: "about", name: viewed.full_name });
    if (context.me && context.me !== viewed.id) found.push({ kind: "related", name: viewed.full_name });
    if (!viewed.birth_year) found.push({ kind: "fill", name: viewed.full_name });
  }
  const next = computeEvents(persons.filter((person) => !isLiving(person)), []).filter(({ type, daysUntil }) => type === "death_anniversary" && daysUntil >= 0 && daysUntil <= SOON).sort((a, b) => a.daysUntil - b.daysUntil)[0];
  if (next) found.push({ kind: "memorial", name: next.personName, date: next.nextOccurrence.toLocaleDateString("vi-VN", { day: "numeric", month: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) });
  const me = persons.find(({ id }) => id === context.me);
  if (me && !viewed) {
    const { parents } = relativesOf(me.id, persons, links);
    // A brother or sister of a parent: whom one calls what is easily mixed up.
    const near = new Set([me.id, ...parents.map(({ person }) => person.id)]);
    const uncle = parents.flatMap(({ person }) => relativesOf(person.id, persons, links).parents).flatMap(({ person }) => relativesOf(person.id, persons, links).children).find(({ person }) => !near.has(person.id));
    if (uncle) found.push({ kind: "related", name: uncle.person.full_name });
  }
  if (context.canEdit) {
    const linked = new Set(links.flatMap(({ person_a, person_b }) => [person_a, person_b]));
    const alone = persons.find(({ id }) => !linked.has(id));
    if (alone) found.push({ kind: "parents", name: alone.full_name });
  }
  for (const kind of ["missing", "days", "numbers"] as const) found.push({ kind });
  return found.slice(0, SHOWN);
}
