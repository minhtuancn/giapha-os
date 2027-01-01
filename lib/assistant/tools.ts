import { z } from "zod";
import type { PrismaAdapter } from "@/lib/db/prisma-adapter";
import { CHILD_TYPES, makesLoop, MARRIAGE_TYPES, missingLinks, relativesOf } from "@/lib/kinship/links";
import { kinshipTermsFor } from "@/lib/kinship/terms";
import { searchCemeteries } from "@/lib/places/cemeteries";
import { refusalOf } from "@/lib/persons/merge";
import { plainWords, searchPlaces } from "@/lib/places/vietnam";
import { PROPOSED_COLUMNS } from "@/lib/proposals/fields";
import { generationsOf } from "@/lib/tree/generations";
import { computeEvents } from "@/utils/eventHelpers";
import { findDuplicates } from "@/utils/fuzzyMatch";
import { computeKinship, type KinshipTermsMap, type RelEdge } from "@/utils/kinshipHelpers";
import { describe, type Family, isLiving, type KnownPerson, markOf, peopleMeant, peopleNamed, PERSON_COLUMNS, type Pointers } from "./family";
import { type Branch, branchNamed, choose, GROUP_PARAMETERS, groupFields, isNarrowed, onlyOne } from "./group";
import { remember } from "./memory";
import { CLEARABLE, cleared, details, eventFields, type Fields, graveFields, type LinkRole, MOST_ROWS, type Option, personFields, type Proposal, type Row, type Who } from "./proposals";
import { SPOKEN_FAITH } from "./words";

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

const MAX_FOUND = 12;
const MAX_LISTED = 300;
/** Names given for each thing a genealogy lacks. */
const MAX_LACKING = 40;
/** Days ahead told at once. */
const MAX_DAYS = 60;
/** Pairs that may be one person, told at once. */
const MAX_PAIRS = 30;
/** People one call may add or correct one by one. */
const MAX_TOLD = 60;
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

const branchesOf = async (context: ToolContext): Promise<Branch[]> => ((await context.db.from("branches").select("id, name").execute()).data ?? []) as Branch[];

const nameFor = (context: ToolContext, person: KnownPerson) => (context.hideLiving && isLiving(person) ? HIDDEN : person.full_name);

function card(context: ToolContext, family: Family, person: KnownPerson) {
  if (context.hideLiving && isLiving(person)) return { name: HIDDEN };
  // A link to anybody but a relative in this family is not in `family`.
  const { parents, spouses, children } = relativesOf(person.id, family.persons, family.links);
  const names = (list: typeof parents) => list.map((entry) => nameFor(context, entry.person as KnownPerson));
  const date = (day: number | null, month: number | null, year: number | null) => (year || month ? [day, month, year].filter(Boolean).join("/") : undefined);
  return {
    ref: markOf(person),
    name: person.full_name,
    gender: person.gender === "male" ? "nam" : person.gender === "female" ? "nữ" : undefined,
    born: date(person.birth_day, person.birth_month, person.birth_year),
    living: isLiving(person),
    died: date(person.death_day, person.death_month, person.death_year),
    died_lunar: date(person.lunar_death_day, person.lunar_death_month, person.lunar_death_year),
    generation: person.generation ?? undefined,
    birthplace: person.place_of_birth ?? undefined,
    religion: person.religion ? (SPOKEN_FAITH[person.religion] ?? person.religion) : undefined,
    saint_name: person.saint_name ?? undefined,
    occupation: person.occupation_detail ?? undefined,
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

const F = (description: string) => ({ type: "boolean", description });
const FAITH = S("Tôn giáo: Phật giáo, Công giáo, Tin Lành, Hồi giáo, Cao Đài, Hòa Hảo, không, khác");
const DETAILS = {
  birth_year: N("Năm sinh dương lịch"),
  birth_month: N("Tháng sinh dương lịch"),
  birth_day: N("Ngày sinh dương lịch"),
  birth_date_is_lunar: F("true nếu ngày sinh là âm lịch"),
  birth_hour: N("Giờ sinh, 0 đến 23"),
  birth_order: N("Con thứ mấy, con cả là 1"),
  is_deceased: { type: "boolean", description: "true nếu đã mất, kể cả khi không rõ ngày" },
  death_year: N("Năm mất"),
  death_month: N("Tháng mất hoặc tháng giỗ"),
  death_day: N("Ngày mất hoặc ngày giỗ, điền cả khi không rõ năm mất"),
  death_date_is_lunar: { type: "boolean", description: "true nếu ngày mất hoặc ngày giỗ là âm lịch" },
  other_names: S("Tên khác, tên húy, tên hiệu"),
  place_of_birth: S("Nơi sinh"),
  address: S("Địa chỉ, nơi ở hiện nay, ví dụ: thôn 7, xã Hồng Phong, tỉnh Ninh Bình. Không ghi địa chỉ vào note"),
  occupation_detail: S("Nghề nghiệp"),
  religion: FAITH,
  saint_name: S("Tên thánh"),
  religious_title: S("Chức sắc tôn giáo"),
  birth_name: S("Tên khai sinh"),
  common_name: S("Tên thường gọi"),
  civil_title: S("Chức danh, phẩm hàm"),
  company: S("Nơi làm việc"),
  position: S("Chức vụ"),
  education_level: S("Học vấn"),
  school_name: S("Trường học"),
  career_description: S("Sự nghiệp, tiểu sử"),
  hobbies: S("Sở thích"),
  last_words: S("Di ngôn"),
  is_in_law: F("Là dâu hoặc rể"),
  generation: N("Đời thứ mấy, chỉ khi người dùng nói"),
  note: S("Điều khác người dùng kể"),
};
/** The same fields inside a list, told once only. */
const BRIEF = Object.fromEntries(Object.entries(DETAILS).map(([key, { type }]) => [key, { type }]));
const GENDER = { type: "string", enum: ["male", "female"] };
const CHANGES = {
  gender: GENDER,
  branch: S("Chuyển vào chi, nhánh tên này"),
  clear: { type: "array", items: { type: "string", enum: [...CLEARABLE] }, description: "Những mục cần xóa trắng vì ghi sai" },
};
const listed = <T extends z.ZodType>(entry: T) => z.preprocess((value) => (typeof value === "string" ? [value] : (value ?? [])), z.array(entry));
const branchName = z.string().trim().max(200).nullish();
const clear = listed(z.enum(CLEARABLE)).optional();
const ROLES = ["parent", "spouse", "child"] as const satisfies readonly LinkRole[];
const name = z.string().trim().min(1).max(200);
const newPerson = details.extend({
  full_name: name,
  gender: z.enum(["male", "female"]),
  parents: z.preprocess((value) => (typeof value === "string" ? [value] : (value ?? [])), z.array(z.string().trim().max(200)).max(2)),
  spouse: z.string().trim().max(200).nullish(),
  child: z.string().trim().max(200).nullish(),
});
const RELATIVES = {
  parents: { type: "array", items: { type: "string" }, description: "Tên cha và mẹ, nếu người dùng nói" },
  spouse: S("Tên vợ hoặc chồng. Luôn điền khi hai người là vợ chồng, kể cả khi người kia vừa được đề nghị"),
  child: S("Tên một người con đã có trong gia phả"),
};

async function addPerson(context: ToolContext, { full_name, gender, parents, spouse, child, ...rest }: z.infer<typeof newPerson>) {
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
    ...(same.length > 0 && { warning: `Gia phả đã có ${same.length} người cùng tên, rất có thể là một người. Nếu người dùng muốn sửa người đã có (ví dụ ghi địa chỉ) thì đừng thêm mới mà dùng propose_change; hãy nói cho người dùng biết để họ bấm Bỏ qua thẻ thêm người.` }),
  };
}

const known = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== false;

/** Only what really changes, next to what the records say now. */
async function rowsFor(context: ToolContext, family: Family, wanted: Array<{ person: KnownPerson; fields: Fields }>, onlyEmpty = false): Promise<{ rows: Row[]; same: number; kept: number; replaced: number }> {
  const columns = [...new Set(wanted.flatMap(({ fields }) => Object.keys(fields)))];
  const { data, error } = await context.db.from("persons").select(["id", ...columns].join(", ")).in("id", wanted.map(({ person }) => person.id)).execute();
  if (error) throw new Error("Không đọc được gia phả.");
  const now = new Map(((data ?? []) as Array<Fields & { id: string }>).map((row) => [row.id, row]));
  const rows: Row[] = [];
  let [same, kept, replaced] = [0, 0, 0];
  for (const { person, fields } of wanted) {
    const record = now.get(person.id);
    if (!record) continue;
    const different = Object.entries(fields).filter(([column, value]) => (known(value) || known(record[column])) && record[column] !== value);
    const changed = onlyEmpty ? different.filter(([column]) => !known(record[column])) : different;
    if (!changed.length) {
      if (different.length) kept++;
      else same++;
      continue;
    }
    if (changed.some(([column]) => known(record[column]))) replaced++;
    rows.push({ id: person.id, name: person.full_name, about: describe(person, family), before: Object.fromEntries(changed.map(([column]) => [column, record[column] ?? null])), fields: Object.fromEntries(changed) });
  }
  return { rows, same, kept, replaced };
}

/** One card for all of them, and what the model is told about it: numbers, no names. */
function proposeRows(context: ToolContext, { rows, same, kept, replaced }: Awaited<ReturnType<typeof rowsFor>>, branches?: Record<string, string>) {
  const already = { ...(same > 0 && { already_so: same }), ...(kept > 0 && { kept_because_filled: kept }) };
  if (!rows.length) return { error: "Không có gì phải sửa: hồ sơ đã ghi như vậy rồi.", ...already };
  context.proposals.push({ id: crypto.randomUUID(), kind: "many", rows, ...(branches && Object.keys(branches).length > 0 && { branches }) });
  return { ok: true, to_change: rows.length, ...already, ...(replaced > 0 && { replaces_something_else: replaced }), note: "Chưa lưu gì. Người dùng xem từng người trong một thẻ, bỏ chọn ai không đúng, rồi bấm Lưu; lưu xong vẫn hoàn tác được." };
}

/** The branch asked for, as a column. */
async function branchField(context: ToolContext, wanted: string | null | undefined): Promise<{ fields: Fields; branches?: Record<string, string> }> {
  if (!wanted) return { fields: {} };
  const branch = branchNamed(wanted, await branchesOf(context));
  if (typeof branch === "string") throw new Error(branch);
  return { fields: { branch_id: branch.id }, branches: { [branch.id]: branch.name } };
}
/** Names of the branches the records are in now, for the reader. */
const namesOf = (rows: Row[], branches: Branch[]) => {
  const used = new Set(rows.flatMap(({ before, fields }) => [before.branch_id, fields.branch_id]));
  return Object.fromEntries(branches.filter(({ id }) => used.has(id)).map((branch) => [branch.id, branch.name]));
};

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
        .slice(0, MAX_DAYS)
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
        return { count: people.length, names: known.slice(0, MAX_LACKING).map((person) => person.full_name), ...(known.length > MAX_LACKING && { more: known.length - MAX_LACKING, see_all: "Dùng list_people với lacks để xem đủ danh sách." }) };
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
    description: "Liệt kê hoặc đếm người trong gia phả theo nhóm: con cháu hoặc tổ tiên của một người, đời, chi, giới tính, còn sống hay đã mất, nơi sinh, tôn giáo, chưa ghi điều gì. Các điều kiện cộng lại.",
    parameters: object(GROUP_PARAMETERS),
    input: groupFields,
    run: async (context, group) => {
      const family = await familyOf(context);
      const { people, error, why } = choose(group, family, context, group.branch ? await branchesOf(context) : []);
      if (error !== undefined) return { error };
      if (why) return { count: 0, why };
      const named = people.filter((person) => !context.hideLiving || !isLiving(person));
      return { count: people.length, names: named.slice(0, MAX_LISTED).map((person) => `${person.full_name}${person.birth_year ? ` (${person.birth_year})` : ""}`), ...(named.length > MAX_LISTED && { more: named.length - MAX_LISTED }) };
    },
  }),
  tool({
    name: "list_branches",
    description: "Các chi, nhánh của dòng họ và số người mỗi chi.",
    parameters: object({}),
    input: z.object({}),
    run: async (context) => {
      const [{ persons }, branches] = await Promise.all([familyOf(context), branchesOf(context)]);
      return { branches: branches.map(({ id, name }) => ({ name, members: persons.filter((person) => person.branch_id === id).length })), without_branch: persons.filter((person) => !person.branch_id).length };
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
        gender: GENDER,
        ...DETAILS,
        ...RELATIVES,
      },
      ["full_name", "gender"],
    ),
    input: newPerson,
    edits: true,
    run: addPerson,
  }),
  tool({
    name: "propose_people",
    description: `Đề nghị thêm NHIỀU người mới một lần, ví dụ cả gia đình hoặc một danh sách. Người đời trên đứng trước. Tối đa ${MAX_TOLD} người mỗi lần gọi; nhiều hơn thì gọi tiếp. Các mục có nghĩa như trong propose_person.`,
    parameters: object({ people: { type: "array", items: object({ full_name: { type: "string" }, ...BRIEF, gender: GENDER, parents: { type: "array", items: { type: "string" } }, spouse: { type: "string" }, child: { type: "string" } }, ["full_name", "gender"]) } }, ["people"]),
    input: z.object({ people: z.array(z.unknown()).min(1).max(MAX_TOLD) }),
    edits: true,
    run: async (context, { people }) => {
      const problems: string[] = [];
      let proposed = 0;
      // One wrong date does not hold back the others.
      for (const [place, entry] of people.entries()) {
        const about = `Người thứ ${place + 1}`;
        const person = newPerson.safeParse(entry);
        if (!person.success) {
          problems.push(`${about}: ${person.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")}`);
          continue;
        }
        try {
          const { warning } = await addPerson(context, person.data) as { warning?: string };
          proposed++;
          if (warning) problems.push(`${about} (${person.data.full_name}): ${warning}`);
        } catch (error) {
          problems.push(`${about} (${person.data.full_name}): ${error instanceof Error ? error.message : "chưa đề nghị được"}`);
        }
      }
      return { ok: proposed > 0, proposed, ...(problems.length > 0 && { problems }), note: "Chưa lưu gì. Người dùng kiểm tra từng thẻ hoặc bấm Lưu cả." };
    },
  }),
  tool({
    name: "propose_change",
    description: "Đề nghị sửa thông tin của một người đã có trong gia phả.",
    parameters: object({ name: S("Tên người cần sửa"), new_name: S("Họ tên mới, nếu sửa tên"), ...DETAILS, ...CHANGES }, ["name"]),
    input: details.extend({ name, new_name: z.string().trim().max(200).nullish(), branch: branchName, clear }),
    edits: true,
    proposes: true,
    run: async (context, { name: wanted, new_name, branch, clear: emptied = [], ...rest }) => {
      const family = await familyOf(context);
      const moved = context.canEdit ? await branchField(context, branch) : { fields: {} };
      const fields: Fields = { ...cleared(context.canEdit ? emptied : []), ...(new_name && { full_name: new_name }), ...personFields(rest), ...moved.fields };
      // A proposal holds what was said; the other calendar is counted when it is approved.
      if (!context.canEdit) for (const column of Object.keys(fields)) if (column.endsWith("_is_leap_month") || (fields.death_day && column.startsWith("lunar_death_")) || (fields.birth_day && column.startsWith("lunar_birth_"))) delete fields[column];
      if (!Object.keys(fields).length) return { error: "Chưa rõ sửa điều gì." };
      const person = who(context, family, wanted);
      if (!person.options.length) return { error: `Không có ai tên ${wanted} trong gia phả.` };
      if (!context.canEdit && Object.keys(fields).some((column) => !PROPOSED_COLUMNS.includes(column))) return { error: "Người dùng chỉ đề nghị sửa được họ tên, tên khác, giới tính, ngày sinh, ngày mất, nơi sinh và ghi chú." };
      context.proposals.push({ id: crypto.randomUUID(), kind: "change", who: { name: person.name, options: person.options }, fields, ...(moved.branches && { branches: moved.branches }), ...(!context.canEdit && { review: true }) });
      return { ok: true, person: told(context, person), note: context.canEdit ? "Người dùng sẽ kiểm tra và bấm Lưu." : "Người dùng sẽ kiểm tra và bấm Gửi, rồi quản trị dòng họ duyệt." };
    },
  }),
  tool({
    name: "propose_group_change",
    description: "Đề nghị ghi CÙNG MỘT điều cho cả nhóm người, ví dụ: con cháu trực hệ của ông A theo Công giáo, nơi sinh của các con ông A (children_of), cả đời 3 vào chi Hai, một nhà cùng một địa chỉ. Máy tự tìm đủ người, không cần liệt kê tên. group chỉ nói những ai; điều cần ghi (tôn giáo mới, địa chỉ...) để trong set. Người dùng xem từng người trước khi lưu.",
    parameters: object(
      {
        group: { ...object(GROUP_PARAMETERS), description: "Những ai được sửa; các điều kiện cộng lại" },
        set: {
          ...object({
            religion: FAITH, place_of_birth: DETAILS.place_of_birth, address: DETAILS.address, occupation_detail: DETAILS.occupation_detail, company: DETAILS.company, school_name: DETAILS.school_name, education_level: DETAILS.education_level,
            gender: GENDER, is_deceased: F("Đã mất"), is_in_law: DETAILS.is_in_law, generation: N("Đời thứ mấy"), ...{ branch: CHANGES.branch, clear: CHANGES.clear },
          }),
          description: "Điều cần ghi",
        },
        shift_generation: N("Cộng thêm (hoặc trừ, số âm) bấy nhiêu đời cho mỗi người"),
        only_empty: F("true: chỉ điền cho người chưa ghi mục đó, giữ nguyên điều đã ghi"),
        whole_family: F("true chỉ khi người dùng nói rõ là cả dòng họ"),
      },
      ["group"],
    ),
    input: z.object({
      group: z.preprocess((value) => value ?? {}, groupFields),
      set: z.preprocess((value) => value ?? {}, details.pick({ religion: true, place_of_birth: true, address: true, occupation_detail: true, company: true, school_name: true, education_level: true, gender: true, is_deceased: true, is_in_law: true, generation: true }).extend({ branch: branchName, clear })),
      shift_generation: z.preprocess((value) => value || undefined, z.coerce.number().int().min(-20).max(20).optional()),
      only_empty: z.preprocess((value) => value === true || value === "true", z.boolean()),
      whole_family: z.preprocess((value) => value === true || value === "true", z.boolean()),
    }),
    edits: true,
    run: async (context, { group: given, set: { branch, clear: emptied = [], ...rest }, shift_generation: shift, only_empty, whole_family }) => {
      // Models often repeat the faith to write as a condition, which would leave only those who have it already.
      // That is only so when the faith is all that is written: with anything else the condition may be meant.
      const onlyFaith = Object.entries({ ...rest, branch, shift }).every(([key, value]) => key === "religion" || value === undefined) && !emptied.length;
      const faithless = onlyFaith && given.religion && given.religion === rest.religion ? { ...given, religion: undefined } : given;
      // So with the birthplace to write: as a condition it is the same words, and finds only who has it already.
      const same = (a?: string | null, b?: string | null) => !!a && !!b && plainWords(a).join(" ") === plainWords(b).join(" ");
      // Only when the birthplace is all that is written: with anything else the condition may be meant.
      const onlyBirthplace = Object.entries({ ...rest, branch, shift }).every(([key, value]) => key === "place_of_birth" || value === undefined) && !emptied.length;
      const group = onlyBirthplace && same(faithless.birthplace, rest.place_of_birth) ? { ...faithless, birthplace: undefined } : faithless;
      if (!isNarrowed(group) && !whole_family) return { error: "Chưa rõ sửa cho nhóm nào, hãy hỏi lại người dùng." };
      const [family, branches, moved] = await Promise.all([familyOf(context), branchesOf(context), branchField(context, branch)]);
      const fields: Fields = { ...cleared(emptied), ...personFields(rest), ...moved.fields };
      if (!Object.keys(fields).length && !shift) return { error: "Chưa rõ ghi điều gì." };
      const { people, error, why } = choose(group, family, context, branches);
      if (error !== undefined) return { error };
      if (!people.length) return { error: why ?? "Không có ai trong nhóm này." };
      const wanted = people.map((person) => ({ person, fields: { ...fields, ...(shift && person.generation != null && person.generation + shift > 0 && { generation: person.generation + shift }) } }));
      const found = await rowsFor(context, family, wanted, only_empty);
      if (found.rows.length > MOST_ROWS) return { error: `Nhóm này có ${found.rows.length} người, mỗi lần sửa được ${MOST_ROWS}. Hãy chia theo đời (generation, to_generation) hoặc theo chi.` };
      return { in_group: people.length, ...proposeRows(context, found, namesOf(found.rows, branches)) };
    },
  }),
  tool({
    name: "propose_changes",
    description: `Đề nghị sửa NHIỀU người, mỗi người một điều khác nhau, trong một thẻ; ví dụ người dùng đưa danh sách năm sinh. Tối đa ${MAX_TOLD} người mỗi lần gọi. Các mục có nghĩa như trong propose_change.`,
    parameters: object({ changes: { type: "array", items: object({ name: { type: "string" }, new_name: { type: "string" }, ...BRIEF, gender: GENDER, branch: { type: "string" }, clear: CHANGES.clear }, ["name"]) } }, ["changes"]),
    input: z.object({ changes: z.array(z.unknown()).min(1).max(MAX_TOLD) }),
    edits: true,
    run: async (context, { changes }) => {
      const [family, branches] = await Promise.all([familyOf(context), branchesOf(context)]);
      const wanted = new Map<string, { person: KnownPerson; fields: Fields }>();
      const problems: string[] = [];
      for (const [place, entry] of changes.entries()) {
        const change = details.extend({ name, new_name: z.string().trim().max(200).nullish(), branch: branchName, clear }).safeParse(entry);
        if (!change.success) {
          problems.push(`Dòng ${place + 1}: ${change.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")}`);
          continue;
        }
        const { name: of, new_name, branch, clear: emptied = [], ...rest } = change.data;
        const person = onlyOne(of, family, context);
        const into = branch ? branchNamed(branch, branches) : null;
        if (typeof person === "string" || typeof into === "string") {
          problems.push(typeof person === "string" ? person : String(into));
          continue;
        }
        try {
          const fields = { ...cleared(emptied), ...(new_name && { full_name: new_name }), ...personFields(rest), ...(into && { branch_id: into.id }) };
          wanted.set(person.id, { person, fields: { ...wanted.get(person.id)?.fields, ...fields } });
        } catch (error) {
          problems.push(`${of}: ${error instanceof Error ? error.message : "chưa đề nghị được"}`);
        }
      }
      if (!wanted.size) return { error: problems.join(" ") || "Chưa rõ sửa ai." };
      const found = await rowsFor(context, family, [...wanted.values()]);
      return { ...proposeRows(context, found, namesOf(found.rows, branches)), ...(problems.length > 0 && { problems }) };
    },
  }),
  tool({
    name: "propose_grave",
    description: "Đề nghị ghi mộ của một người đã mất: nghĩa trang, địa chỉ, tọa độ, văn bia. Điều không nói đến giữ nguyên.",
    parameters: object({ name: S("Tên người đã mất"), cemetery_name: S("Tên nghĩa trang"), cemetery_address: S("Địa chỉ nghĩa trang"), gps_lat: { type: "number", description: "Vĩ độ" }, gps_lng: { type: "number", description: "Kinh độ" }, epitaph: S("Văn bia") }, ["name"]),
    input: graveFields.extend({ name }),
    edits: true,
    run: async (context, { name: wanted, ...given }) => {
      const grave = Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined));
      if (!Object.keys(grave).length) return { error: "Chưa rõ ghi điều gì về mộ." };
      if ((given.gps_lat === undefined) !== (given.gps_lng === undefined)) return { error: "Tọa độ cần đủ vĩ độ và kinh độ." };
      const person = who(context, await familyOf(context), wanted);
      if (!person.options.length) return { error: `Không có ai tên ${wanted} trong gia phả.` };
      context.proposals.push({ id: crypto.randomUUID(), kind: "grave", who: { name: person.name, options: person.options }, grave });
      return { ok: true, person: told(context, person), note: "Người dùng sẽ kiểm tra và bấm Lưu." };
    },
  }),
  tool({
    name: "propose_unlink",
    description: "Đề nghị gỡ quan hệ ghi nhầm giữa hai người (cha mẹ con hoặc vợ chồng). Hai người vẫn còn trong gia phả.",
    parameters: object({ name: S("Tên người thứ nhất"), other: S("Tên người thứ hai") }, ["name", "other"]),
    input: z.object({ name, other: name }),
    edits: true,
    run: async (context, input) => {
      const family = await familyOf(context);
      const [first, other] = [onlyOne(input.name, family, context), onlyOne(input.other, family, context)];
      if (typeof first === "string") return { error: first };
      if (typeof other === "string") return { error: other };
      const link = family.links.find(({ type, person_a, person_b }) => [...CHILD_TYPES, ...MARRIAGE_TYPES].includes(type) && ((person_a === first.id && person_b === other.id) || (person_a === other.id && person_b === first.id)));
      if (!link) return { error: "Hai người này không được nối trực tiếp với nhau." };
      if (context.proposals.some((proposal) => proposal.kind === "unlink" && !proposal.done && proposal.linkId === link.id)) return { ok: true, note: "Đã đề nghị rồi." };
      context.proposals.push({ id: crypto.randomUUID(), kind: "unlink", linkId: link.id, role: MARRIAGE_TYPES.includes(link.type) ? "spouse" : link.person_a === other.id ? "parent" : "child", who: option(family)(first), other: option(family)(other) });
      return { ok: true, note: "Người dùng sẽ kiểm tra và bấm Lưu." };
    },
  }),
  tool({
    name: "propose_link",
    description: "Đề nghị nối hai người đã có trong gia phả: cha mẹ, vợ chồng hoặc con.",
    parameters: object({ name: S("Tên người thứ nhất"), other: S("Tên người thứ hai"), role: { type: "string", enum: [...ROLES], description: "Người thứ hai là gì của người thứ nhất" }, adopted: F("Con nuôi, cha mẹ nuôi") }, ["name", "other", "role"]),
    input: z.object({ name, other: name, role: z.enum(ROLES), adopted: z.boolean().nullish() }),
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
      context.proposals.push({ id: crypto.randomUUID(), kind: "link", role: input.role, who: first, other, ...(input.adopted && input.role !== "spouse" && { adopted: true as const }) });
      return { ok: true, people: [told(context, first), told(context, other)], note: "Người dùng sẽ kiểm tra và bấm Lưu." };
    },
  }),
  tool({
    name: "find_duplicates",
    description: "Tìm những người có thể bị nhập trùng trong gia phả: tên gần giống, năm sinh và giới tính không khác nhau. Dùng trước propose_merge.",
    parameters: object({}),
    input: z.object({}),
    edits: true,
    run: async (context) => {
      const family = await familyOf(context);
      const lite = family.persons.map(({ id, full_name, birth_year, gender }) => ({ id, full_name, birth_year, gender }));
      const byId = new Map(family.persons.map((person) => [person.id, person]));
      const pairs = findDuplicates(lite, 0.85, lite.length)
        .map(({ a, b, score }) => ({ a: byId.get(a.id)!, b: byId.get(b.id)!, score }))
        .filter(({ a, b }) => !refusalOf(a.id, b.id, family.links as Parameters<typeof refusalOf>[2]))
        .slice(0, MAX_PAIRS);
      const shown = (person: KnownPerson) => (context.hideLiving && isLiving(person) ? HIDDEN : `${markOf(person)} ${person.full_name} (${describe(person, family)})`);
      return pairs.length
        ? { count: pairs.length, pairs: pairs.map(({ a, b, score }) => ({ first: shown(a), second: shown(b), alike: `${Math.round(score * 100)}%` })), note: "Dùng propose_merge với mã # của hai người để người dùng xem và gộp từng cặp." }
        : { count: 0, note: "Không thấy ai bị nhập trùng." };
    },
  }),
  tool({
    name: "propose_merge",
    description: "Đề nghị gộp hai hồ sơ của CÙNG MỘT người: hồ sơ thứ hai được gộp vào hồ sơ thứ nhất (quan hệ, ảnh, ngày giỗ, điều còn thiếu), rồi bị xóa. Dùng mã # khi có người trùng tên. Người dùng chọn giữ hồ sơ nào và bấm Gộp.",
    parameters: object({ name: S("Hồ sơ giữ lại, thường là hồ sơ đầy đủ hơn"), other: S("Hồ sơ trùng sẽ gộp vào và xóa đi") }, ["name", "other"]),
    input: z.object({ name, other: name }),
    edits: true,
    run: async (context, input) => {
      const family = await familyOf(context);
      const [keep, drop] = [onlyOne(input.name, family, context), onlyOne(input.other, family, context)];
      if (typeof keep === "string") return { error: keep };
      if (typeof drop === "string") return { error: drop };
      if (keep.id === drop.id) return { error: "Đó là cùng một hồ sơ." };
      const refusal = refusalOf(keep.id, drop.id, family.links as Parameters<typeof refusalOf>[2]);
      if (refusal) return { error: refusal === "LINE" ? "Không gộp được: người này là tổ tiên hoặc con cháu của người kia." : "Không gộp được: gộp lại thì một người có hơn hai cha mẹ." };
      if (context.proposals.some((proposal) => proposal.kind === "merge" && !proposal.done && [proposal.keep.id, proposal.drop.id].sort().join() === [keep.id, drop.id].sort().join())) return { ok: true, note: "Đã đề nghị rồi." };
      context.proposals.push({ id: crypto.randomUUID(), kind: "merge", keep: option(family)(keep), drop: option(family)(drop) });
      return { ok: true, note: "Chưa gộp gì. Người dùng chọn giữ hồ sơ nào rồi bấm Gộp; hồ sơ kia bị xóa sau khi chuyển hết sang." };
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
