import { z } from "zod";
import type { PrismaAdapter } from "@/lib/db/prisma-adapter";
import { CHILD_TYPES, makesLoop, missingLinks, relativesOf } from "@/lib/kinship/links";
import { kinshipTermsFor } from "@/lib/kinship/terms";
import { searchCemeteries } from "@/lib/places/cemeteries";
import { plainWords, searchPlaces } from "@/lib/places/vietnam";
import { PROPOSED_COLUMNS } from "@/lib/proposals/fields";
import { generationsOf } from "@/lib/tree/generations";
import { computeEvents } from "@/utils/eventHelpers";
import { computeKinship, type KinshipTermsMap, type RelEdge } from "@/utils/kinshipHelpers";
import { describe, type Family, isLiving, type KnownPerson, peopleMeant, peopleNamed, PERSON_COLUMNS, type Pointers } from "./family";
import { remember } from "./memory";
import { details, eventFields, type LinkRole, type Option, personFields, type Proposal, type Who } from "./proposals";

export interface ToolContext extends Pointers {
  /** Confined to the family of the caller. */
  db: PrismaAdapter;
  familyId: string;
  canEdit: boolean;
  /** May not edit, but corrections of this person are sent to those who may. */
  mayPropose?: boolean;
  /** An outside service answers: the living stay unnamed. */
  hideLiving: boolean;
  /** Who asks: decides the words of kinship. */
  userId?: string;
  /** Filled by the tools that suggest changes, including earlier ones of this talk. */
  proposals: Proposal[];
  /** Words for relatives, when not those of the database. */
  terms?: KinshipTermsMap;
  /** Read once for a question. */
  family?: Promise<Family>;
}

const MAX_FOUND = 8;
const MAX_LISTED = 40;
const isMe = (name: string) => /^(tôi|mình|me|我)$/iu.test(name.trim().normalize("NFC"));
const HIDDEN = "người còn sống (tên được giữ kín)";

export function familyOf(context: ToolContext): Promise<Family> {
  context.family ??= (async () => {
    const [{ data: persons, error }, { data: links, error: linkError }] = await Promise.all([
      context.db.from("persons").select(PERSON_COLUMNS).execute(),
      context.db.from("relationships").select("id, type, person_a, person_b, marriage_order").execute(),
    ]);
    if (error || linkError) throw new Error("Không đọc được gia phả.");
    return { persons: (persons ?? []) as KnownPerson[], links: (links ?? []) as Family["links"] };
  })();
  return context.family;
}

const nameFor = (context: ToolContext, person: KnownPerson) => (context.hideLiving && isLiving(person) ? HIDDEN : person.full_name);

function card(context: ToolContext, family: Family, person: KnownPerson) {
  if (context.hideLiving && isLiving(person)) return { name: HIDDEN };
  // A link to anybody but a relative in this family is not in `family`.
  const { parents, spouses, children } = relativesOf(person.id, family.persons, family.links);
  const names = (list: typeof parents) => list.map((entry) => nameFor(context, entry.person as KnownPerson));
  const date = (day: number | null, month: number | null, year: number | null) => (year || month ? [day, month, year].filter(Boolean).join("/") : undefined);
  return {
    name: person.full_name,
    gender: person.gender === "male" ? "nam" : person.gender === "female" ? "nữ" : undefined,
    born: date(person.birth_day, person.birth_month, person.birth_year),
    living: isLiving(person),
    died: date(person.death_day, person.death_month, person.death_year),
    died_lunar: date(person.lunar_death_day, person.lunar_death_month, person.lunar_death_year),
    generation: person.generation ?? undefined,
    birthplace: person.place_of_birth ?? undefined,
    parents: names(parents),
    spouses: names(spouses),
    children: names(children),
  };
}

const option = (family: Family) => (person: KnownPerson): Option => ({ id: person.id, name: person.full_name, about: describe(person, family), generation: person.generation, branch_id: person.branch_id });

/** Whom a name means: first the people of this talk, who are not in the tree yet. */
function who(context: ToolContext, family: Family, name: string): Who {
  const same = (person: { full_name?: unknown }) => typeof person.full_name === "string" && peopleNamed(name, [{ full_name: person.full_name, other_names: null } as KnownPerson]).length > 0;
  const options = peopleMeant(name, family.persons, context).slice(0, MAX_FOUND).map(option(family));
  const draft = context.proposals.findLast((proposal) => proposal.kind === "add" && !proposal.done && same(proposal.person));
  return { name: name.trim(), options, ...(draft && { draft: draft.id }) };
}

const told = (context: ToolContext, { name, options, draft }: Who) => {
  if (draft) return `${name}: người mới được đề nghị ở trên`;
  if (context.hideLiving) return `${name}: ${options.length ? "người dùng sẽ chọn trong danh sách" : "chưa có trong gia phả"}`;
  return options.length === 1 ? `${options[0].name} (${options[0].about})` : options.length ? `${name}: ${options.length} người trùng tên, người dùng sẽ chọn` : `${name}: chưa có trong gia phả`;
};

interface Tool<Input> {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  input: z.ZodType<Input>;
  /** Suggests a change; only for those who may make it. */
  edits?: boolean;
  /** Others may suggest it too, and an editor decides. */
  proposes?: boolean;
  /** Kept for one person, so not in a group and not by an outside service. */
  personal?: boolean;
  run: (context: ToolContext, input: Input) => Promise<unknown>;
}
const tool = <Input>(definition: Tool<Input>): Tool<any> => definition;

const S = (description: string) => ({ type: "string", description });
const N = (description: string) => ({ type: "integer", description });
const object = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });

const DETAILS = {
  birth_year: N("Năm sinh dương lịch"),
  birth_month: N("Tháng sinh dương lịch"),
  birth_day: N("Ngày sinh dương lịch"),
  birth_order: N("Con thứ mấy, con cả là 1"),
  is_deceased: { type: "boolean", description: "true nếu đã mất, kể cả khi không rõ ngày" },
  death_year: N("Năm mất"),
  death_month: N("Tháng mất hoặc tháng giỗ"),
  death_day: N("Ngày mất hoặc ngày giỗ, điền cả khi không rõ năm mất"),
  death_date_is_lunar: { type: "boolean", description: "true nếu ngày mất hoặc ngày giỗ là âm lịch" },
  other_names: S("Tên khác, tên húy, tên hiệu"),
  place_of_birth: S("Nơi sinh"),
  occupation_detail: S("Nghề nghiệp"),
  note: S("Điều khác người dùng kể"),
};
const ROLES = ["parent", "spouse", "child"] as const satisfies readonly LinkRole[];
const name = z.string().trim().min(1).max(200);

type Relation =
  | { a: string; b: string; aCallsB: string; bCallsA: string; explanation: string }
  | { problem: "several" | "notLinked" | "nobody" | "noPath"; name: string; people?: Array<ReturnType<typeof card>> };

/** What two people call each other. What stands in the way is named, not told: the model and a reader are told in their own words. */
export async function relationOf(context: ToolContext, fromName: string, toName: string): Promise<Relation> {
  const family = await familyOf(context);
  const [from, to] = [fromName, toName].map((wanted) => peopleMeant(wanted, family.persons, context));
  for (const [list, wanted] of [[from, fromName], [to, toName]] as const) {
    if (list.length > 1) return { problem: "several", name: wanted, people: list.slice(0, MAX_FOUND).map((person) => card(context, family, person)) };
    if (!list.length) return { problem: isMe(wanted) ? "notLinked" : "nobody", name: wanted };
  }
  const terms = context.terms ?? await kinshipTermsFor(context.familyId, context.userId);
  const result = computeKinship(from[0], to[0], family.persons, family.links as RelEdge[], terms);
  if (!result || result.distance < 0) return { problem: "noPath", name: toName };
  return { a: nameFor(context, from[0]), b: nameFor(context, to[0]), aCallsB: result.aCallsB, bCallsA: result.bCallsA, explanation: result.description };
}

export const TOOLS = [
  tool({
    name: "find_person",
    description: "Tìm người trong gia phả theo tên: năm sinh, năm mất, ngày giỗ, đời, cha mẹ, vợ chồng, con. Gõ không dấu cũng được.",
    parameters: object({ name: S("Tên hoặc một phần tên") }, ["name"]),
    input: z.object({ name }),
    run: async (context, input) => {
      const family = await familyOf(context);
      const found = peopleMeant(input.name, family.persons, context);
      return { count: found.length, people: found.slice(0, MAX_FOUND).map((person) => card(context, family, person)) };
    },
  }),
  tool({
    name: "how_related",
    description: "Hai người gọi nhau là gì (bác, chú, cô, cậu, dì...). Luôn dùng công cụ này cho câu hỏi xưng hô giữa hai người cụ thể.",
    parameters: object({ from: S("Tên người gọi; \"tôi\" là người đang hỏi"), to: S("Tên người được gọi; \"tôi\" là người đang hỏi") }, ["from", "to"]),
    input: z.object({ from: name, to: name }),
    run: async (context, input) => {
      const found = await relationOf(context, input.from, input.to);
      if ("problem" in found) {
        const { problem, name: wanted, people = [] } = found;
        const error = {
          several: `Có ${people.length} người tên ${wanted}, hãy hỏi rõ là ai.`,
          notLinked: "Tài khoản của người hỏi chưa nối với ai trong gia phả. Nối ở trang Tài khoản của tôi.",
          nobody: `Không có ai tên ${wanted}.`,
          noPath: "Gia phả chưa có đường nối giữa hai người.",
        }[problem];
        return { error, people };
      }
      const { a, b, aCallsB, bCallsA, explanation } = found;
      return { [`${a} gọi ${b} là`]: aCallsB, [`${b} gọi ${a} là`]: bCallsA, ...(!context.hideLiving && { explanation }) };
    },
  }),
  tool({
    name: "upcoming_days",
    description: "Các ngày giỗ, sinh nhật và sự kiện sắp tới của dòng họ, kèm ngày dương lịch.",
    parameters: object({ days: N("Trong bao nhiêu ngày tới, mặc định 30") }),
    input: z.object({ days: z.preprocess((value) => value || 30, z.coerce.number().int().min(1).max(366)) }),
    run: async (context, input) => {
      const { persons } = await familyOf(context);
      const shown = context.hideLiving ? persons.filter((person) => !isLiving(person)) : persons;
      // The title of an event may name the living.
      const { data: events } = context.hideLiving ? { data: [] } : await context.db.from("custom_events").select("id, name, content, event_date, location, created_by, lunar_month, lunar_day").execute();
      return computeEvents(shown, (events ?? []) as Parameters<typeof computeEvents>[1])
        .filter(({ daysUntil }) => daysUntil >= 0 && daysUntil <= input.days)
        .sort((a, b) => a.daysUntil - b.daysUntil)
        .slice(0, 20)
        .map((event) => ({
          name: event.personName,
          what: event.type === "death_anniversary" ? "giỗ" : event.type === "birthday" ? "sinh nhật" : "sự kiện",
          date: event.eventDateLabel,
          on: event.nextOccurrence.toLocaleDateString("vi-VN"),
          in_days: event.daysUntil,
        }));
    },
  }),
  tool({
    name: "missing_information",
    description: "Những gì gia phả còn thiếu: ai chưa nối cha mẹ, chưa có năm sinh, chưa có ngày giỗ, mộ chưa có vị trí.",
    parameters: object({}),
    input: z.object({}),
    run: async (context) => {
      const { persons, links } = await familyOf(context);
      const { alone, withoutParents } = missingLinks(persons, links);
      const { count } = await context.db.from("grave_records").select("id", { count: "exact", head: true }).is("gps_lat", null).execute();
      const list = (people: Array<{ id: string }>) => {
        const known = people.map(({ id }) => persons.find((person) => person.id === id)!).filter((person) => !context.hideLiving || !isLiving(person));
        return { count: people.length, names: known.slice(0, 10).map((person) => person.full_name) };
      };
      return {
        members: persons.length,
        not_linked_to_anyone: list(alone),
        without_parents: list(withoutParents.filter((person) => !persons.find(({ id }) => id === person.id)?.is_in_law)),
        without_birth_year: list(persons.filter((person) => !person.birth_year)),
        deceased_without_anniversary: list(persons.filter((person) => !isLiving(person) && !person.lunar_death_month && !person.death_month)),
        graves_without_position: count ?? 0,
      };
    },
  }),
  tool({
    name: "list_people",
    description: "Liệt kê hoặc đếm người trong gia phả theo đời, giới tính, còn sống hay đã mất, nơi sinh.",
    parameters: object({ generation: N("Đời thứ mấy"), gender: { type: "string", enum: ["male", "female"] }, living: { type: "boolean", description: "true: còn sống, false: đã mất" }, birthplace: S("Một phần nơi sinh") }),
    input: z.object({ generation: z.coerce.number().int().min(1).max(100).nullish(), gender: z.enum(["male", "female"]).nullish(), living: z.boolean().nullish(), birthplace: z.string().trim().max(200).nullish() }),
    run: async (context, { generation, gender, living, birthplace }) => {
      const { persons, links } = await familyOf(context);
      const generations = generationsOf(persons, links);
      const place = plainWords(birthplace ?? "").join(" ");
      const found = persons.filter((person) =>
        (generation == null || generations.get(person.id) === generation) && (gender == null || person.gender === gender) && (living == null || isLiving(person) === living) &&
        (!place || plainWords(person.place_of_birth ?? "").join(" ").includes(place)));
      const named = found.filter((person) => !context.hideLiving || !isLiving(person));
      return { count: found.length, names: named.slice(0, MAX_LISTED).map((person) => `${person.full_name}${person.birth_year ? ` (${person.birth_year})` : ""}`), ...(named.length > MAX_LISTED && { more: named.length - MAX_LISTED }) };
    },
  }),
  tool({
    name: "family_numbers",
    description: "Số liệu của dòng họ: tổng số người, nam, nữ, còn sống, đã mất, số người mỗi đời, tuổi thọ trung bình.",
    parameters: object({}),
    input: z.object({}),
    run: async (context) => {
      const { persons, links } = await familyOf(context);
      const generations: Record<string, number> = {};
      for (const generation of [...generationsOf(persons, links).values()].sort((a, b) => a - b)) generations[generation] = (generations[generation] ?? 0) + 1;
      const ages = persons.flatMap(({ birth_year, death_year }) => (birth_year && death_year && death_year >= birth_year ? [death_year - birth_year] : []));
      const living = persons.filter(isLiving).length;
      return {
        members: persons.length, men: persons.filter(({ gender }) => gender === "male").length, women: persons.filter(({ gender }) => gender === "female").length, living, deceased: persons.length - living, generations,
        ...(ages.length > 0 && { average_age_at_death: Math.round(ages.reduce((sum, age) => sum + age, 0) / ages.length), counted_from: ages.length }),
      };
    },
  }),
  tool({
    name: "find_grave",
    description: "Mộ của một người nằm ở đâu: nghĩa trang, địa chỉ, tọa độ.",
    parameters: object({ name: S("Tên người đã mất") }, ["name"]),
    input: z.object({ name }),
    run: async (context, input) => {
      const { persons } = await familyOf(context);
      const people = peopleMeant(input.name, persons, context).filter((person) => !context.hideLiving || !isLiving(person)).slice(0, MAX_FOUND);
      if (!people.length) return { error: `Không có ai tên ${input.name}.` };
      const { data } = await context.db.from("grave_records").select("person_id, cemetery_name, cemetery_address, gps_lat, gps_lng").in("person_id", people.map(({ id }) => id)).execute();
      const graves = ((data ?? []) as Array<Record<string, any>>).map((grave) => ({
        name: people.find(({ id }) => id === grave.person_id)!.full_name,
        cemetery: grave.cemetery_name ?? undefined,
        address: grave.cemetery_address ?? undefined,
        ...(grave.gps_lat != null && grave.gps_lng != null && { map: `https://www.google.com/maps/search/?api=1&query=${grave.gps_lat},${grave.gps_lng}` }),
      }));
      return graves.length ? { graves } : { graves, note: "Chưa ghi mộ phần của người này." };
    },
  }),
  tool({
    name: "remember",
    description: "Ghi nhớ lâu dài một điều người dùng nhờ nhớ, cho riêng họ. Chỉ dùng khi họ nói rõ là hãy nhớ.",
    parameters: object({ content: S("Một câu ngắn, đủ nghĩa khi đọc riêng") }, ["content"]),
    input: z.object({ content: z.string().trim().min(1).max(300) }),
    personal: true,
    run: async (context, { content }) => {
      const kept = await remember(context.db, context.familyId, context.userId!, content);
      return kept === "kept" || kept === "known" ? { ok: true } : { error: kept === "full" ? "Đã nhớ đủ 30 điều. Hãy bảo người dùng xóa bớt trong mục Các cuộc trò chuyện." : "Chưa ghi được." };
    },
  }),
  tool({
    name: "find_cemetery",
    description: "Tìm nghĩa trang, nghĩa trang liệt sĩ theo tên hoặc theo xã, tỉnh.",
    parameters: object({ query: S("Tên nghĩa trang hoặc địa chỉ") }, ["query"]),
    input: z.object({ query: name }),
    run: async (_context, input) => {
      const { near, cemeteries } = searchCemeteries({ q: input.query, limit: 5 });
      return { near, cemeteries: cemeteries.map((entry) => ({ name: entry.name, address: entry.address, km: entry.km, lat: entry.lat, lng: entry.lng })) };
    },
  }),
  tool({
    name: "find_address",
    description: "Đổi địa chỉ cũ hoặc viết tắt sang tên xã, phường, tỉnh hiện nay.",
    parameters: object({ address: S("Địa chỉ người dùng nói") }, ["address"]),
    input: z.object({ address: name }),
    run: async (_context, input) => searchPlaces(input.address, 5).places.map(({ label }) => label),
  }),
  tool({
    name: "propose_person",
    description: "Đề nghị thêm MỘT người mới. Gọi một lần cho mỗi người; người đời trên trước. Chỉ điền điều người dùng đã nói.",
    parameters: object(
      {
        full_name: S("Họ tên đầy đủ, không kèm cụ, ông, bà"),
        gender: { type: "string", enum: ["male", "female"] },
        ...DETAILS,
        parents: { type: "array", items: { type: "string" }, description: "Tên cha và mẹ, nếu người dùng nói" },
        spouse: S("Tên vợ hoặc chồng. Luôn điền khi hai người là vợ chồng, kể cả khi người kia vừa được đề nghị"),
        child: S("Tên một người con đã có trong gia phả"),
      },
      ["full_name", "gender"],
    ),
    input: details.extend({
      full_name: name,
      gender: z.enum(["male", "female"]),
      parents: z.preprocess((value) => (typeof value === "string" ? [value] : (value ?? [])), z.array(z.string().trim().max(200)).max(2)),
      spouse: z.string().trim().max(200).nullish(),
      child: z.string().trim().max(200).nullish(),
    }),
    edits: true,
    run: async (context, { full_name, gender, parents, spouse, child, ...rest }) => {
      const family = await familyOf(context);
      const twin = context.proposals.find((proposal) => proposal.kind === "add" && !proposal.done && proposal.person.full_name === full_name && (proposal.person.birth_year ?? null) === (rest.birth_year ?? null));
      if (twin) return { ok: true, note: "Đã đề nghị người này rồi, không cần gọi lại." };
      const person = { full_name, gender, ...personFields(rest) };
      const links = [
        ...parents.filter(Boolean).map((parent) => ({ role: "parent" as const, ...who(context, family, parent) })),
        ...(spouse ? [{ role: "spouse" as const, ...who(context, family, spouse) }] : []),
        ...(child ? [{ role: "child" as const, ...who(context, family, child) }] : []),
      ];
      const same = peopleNamed(full_name, family.persons).slice(0, MAX_FOUND).map(option(family));
      context.proposals.push({ id: crypto.randomUUID(), kind: "add", person, links, same });
      return {
        ok: true,
        note: "Người dùng sẽ thấy thẻ đề nghị để kiểm tra và bấm Lưu. Chưa có gì được lưu.",
        links: links.map((link) => told(context, link)),
        ...(same.length > 0 && { warning: `Gia phả đã có ${same.length} người cùng tên, có thể là một người.` }),
      };
    },
  }),
  tool({
    name: "propose_change",
    description: "Đề nghị sửa thông tin của một người đã có trong gia phả.",
    parameters: object({ name: S("Tên người cần sửa"), new_name: S("Họ tên mới, nếu sửa tên"), ...DETAILS }, ["name"]),
    input: details.extend({ name, new_name: z.string().trim().max(200).nullish() }),
    edits: true,
    proposes: true,
    run: async (context, { name: wanted, new_name, ...rest }) => {
      const family = await familyOf(context);
      const fields: ReturnType<typeof personFields> = { ...(new_name && { full_name: new_name }), ...personFields(rest) };
      // A proposal holds what was said; the other calendar is counted when it is approved.
      if (!context.canEdit) for (const column of Object.keys(fields)) if (column.endsWith("_is_leap_month") || (fields.death_day && column.startsWith("lunar_death_"))) delete fields[column];
      if (!Object.keys(fields).length) return { error: "Chưa rõ sửa điều gì." };
      const person = who(context, family, wanted);
      if (!person.options.length) return { error: `Không có ai tên ${wanted} trong gia phả.` };
      if (!context.canEdit && Object.keys(fields).some((column) => !PROPOSED_COLUMNS.includes(column))) return { error: "Người dùng chỉ đề nghị sửa được họ tên, tên khác, giới tính, ngày sinh, ngày mất, nơi sinh và ghi chú." };
      context.proposals.push({ id: crypto.randomUUID(), kind: "change", who: { name: person.name, options: person.options }, fields, ...(!context.canEdit && { review: true }) });
      return { ok: true, person: told(context, person), note: context.canEdit ? "Người dùng sẽ kiểm tra và bấm Lưu." : "Người dùng sẽ kiểm tra và bấm Gửi, rồi quản trị dòng họ duyệt." };
    },
  }),
  tool({
    name: "propose_link",
    description: "Đề nghị nối hai người đã có trong gia phả: cha mẹ, vợ chồng hoặc con.",
    parameters: object({ name: S("Tên người thứ nhất"), other: S("Tên người thứ hai"), role: { type: "string", enum: [...ROLES], description: "Người thứ hai là gì của người thứ nhất" } }, ["name", "other", "role"]),
    input: z.object({ name, other: name, role: z.enum(ROLES) }),
    edits: true,
    run: async (context, input) => {
      const family = await familyOf(context);
      const [first, other] = [who(context, family, input.name), who(context, family, input.other)];
      for (const person of [first, other]) if (!person.options.length && !person.draft) return { error: `Không có ai tên ${person.name}. Hãy dùng propose_person để thêm trước.` };
      if (first.options.length === 1 && other.options.length === 1 && !first.draft && !other.draft) {
        const [a, b] = [first.options[0].id, other.options[0].id];
        if (a === b) return { error: "Đó là cùng một người." };
        if (family.links.some((link) => (link.person_a === a && link.person_b === b) || (link.person_a === b && link.person_b === a))) return { error: "Hai người đã được nối với nhau." };
        if (input.role !== "spouse" && makesLoop(...((input.role === "parent" ? [b, a] : [a, b]) as [string, string]), family.links)) return { error: "Không thể: người này là con cháu của người kia." };
        const child = input.role === "parent" ? a : b;
        if (input.role !== "spouse" && family.links.filter((link) => CHILD_TYPES.includes(link.type) && link.person_b === child).length >= 2) return { error: "Người con đã có đủ cha mẹ." };
      }
      context.proposals.push({ id: crypto.randomUUID(), kind: "link", role: input.role, who: first, other });
      return { ok: true, people: [told(context, first), told(context, other)], note: "Người dùng sẽ kiểm tra và bấm Lưu." };
    },
  }),
  tool({
    name: "propose_event",
    description: "Đề nghị tạo một sự kiện của dòng họ (họp họ, giỗ, cưới, khánh thành).",
    parameters: object({ name: S("Tên sự kiện"), date: S("Ngày dương lịch, dạng YYYY-MM-DD"), lunar_day: N("Ngày âm lịch, nếu lặp lại hằng năm theo âm lịch"), lunar_month: N("Tháng âm lịch"), location: S("Nơi tổ chức"), content: S("Nội dung") }, ["name"]),
    input: eventFields,
    edits: true,
    run: async (context, event) => {
      if (!event.event_date && !(event.lunar_day && event.lunar_month)) return { error: "Chưa rõ ngày nào, hãy hỏi lại người dùng." };
      context.proposals.push({ id: crypto.randomUUID(), kind: "event", event });
      return { ok: true, note: "Người dùng sẽ kiểm tra và bấm Lưu." };
    },
  }),
];

/** What this context may use; checked again when a tool is called. */
const allowed = (context: Pick<ToolContext, "canEdit" | "mayPropose" | "userId" | "hideLiving">) => ({ edits, proposes, personal }: Tool<any>) =>
  (!edits || context.canEdit || Boolean(proposes && context.mayPropose)) && (!personal || Boolean(context.userId && !context.hideLiving));

/** In the form models are told about tools. */
export function toolList(context: Pick<ToolContext, "canEdit" | "mayPropose" | "userId" | "hideLiving">) {
  return TOOLS.filter(allowed(context)).map(({ name, description, parameters }) => ({ type: "function", function: { name, description, parameters } }));
}

/** Answers in text whatever happens: the model reads what went wrong and may try again. */
export async function runTool(context: ToolContext, wanted: string, args: string): Promise<string> {
  const found = TOOLS.find(({ name }) => name === wanted);
  if (!found || !allowed(context)(found)) return JSON.stringify({ error: "Không có công cụ này." });
  try {
    const input = found.input.safeParse(JSON.parse(args || "{}"));
    if (!input.success) return JSON.stringify({ error: input.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ") });
    return JSON.stringify(await found.run(context, input.data));
  } catch (error) {
    return JSON.stringify({ error: error instanceof Error ? error.message : "Công cụ gặp lỗi." });
  }
}
