import { z } from "zod";
import { CHILD_TYPES, type Link, MARRIAGE_TYPES } from "@/lib/kinship/links";
import { plainWords } from "@/lib/places/vietnam";
import { generationsOf } from "@/lib/tree/generations";
import { describe, type Family, isLiving, type KnownPerson, markOf, peopleMeant, type Pointers } from "./family";
import { toPlain } from "@/utils/plain";
import { FAITH_NAMES, faithOf, isUnknownFaith, SPOKEN_FAITH } from "./words";

/** What a record can lack, for "who has no ...". */
const LACKS: Record<string, (person: KnownPerson) => boolean> = {
  birth_year: (person) => !person.birth_year,
  death_date: (person) => !isLiving(person) && !person.death_month && !person.lunar_death_month,
  place_of_birth: (person) => !person.place_of_birth?.trim(),
  religion: (person) => !person.religion,
  branch: (person) => !person.branch_id,
  occupation: (person) => !person.occupation_detail?.trim(),
};

const absent = (value: unknown) => (value === "" || value === null || value === "null" ? undefined : value);
/** Words models use for "no condition": they narrow nothing. */
const ANY = new Set(["any", "all", "every", "*", "moi", "tat ca", "bat ky", "bat ki", "moi ton giao", "tat ca ton giao", "bat ky ton giao", "ca nam ca nu", "ca hai"]);
const anyAtAll = (value: string) => ANY.has(toPlain(value).trim().replace(/\s+/g, " "));
// Only spaces is no condition either: it must not pass for one.
const words = z.preprocess((value) => absent(typeof value === "string" ? value.trim() : value), z.string().max(200).optional());
// Models fill a condition they do not need with 0 or words such as "không": it narrows nothing.
const count = z.preprocess((value) => {
  const given = absent(typeof value === "string" ? value.trim() : value);
  if (given === undefined || given === 0 || given === "0") return undefined;
  if (typeof given !== "string" || /^\d+$/.test(given)) return given;
  // "đời 3" is 3; a placeholder narrows nothing; anything else stays, so the call is refused and corrected.
  const digits = /\d+/.exec(given)?.[0];
  return digits ?? (anyAtAll(given) || ["khong", "none", "no", "-", "undefined"].includes(toPlain(given).trim()) ? undefined : given);
}, z.coerce.number().int().min(1).max(100).optional());

const yes = z.preprocess((value) => (value === "true" ? true : value === "false" ? false : absent(value)), z.boolean().optional());

export const groupFields = z.object({
  names: z.preprocess((value) => (typeof value === "string" ? value.split(/[,;\n]/).filter((name) => name.trim()) : absent(value)), z.array(z.string().trim().min(1).max(200)).max(200).optional()),
  descendants_of: words,
  children_of: words,
  siblings_of: words,
  ancestors_of: words,
  include_self: yes,
  include_spouses: yes,
  generation: count,
  to_generation: count,
  gender: z.preprocess((value) => (typeof value === "string" && anyAtAll(value) ? undefined : absent(value)), z.enum(["male", "female"]).optional()),
  living: yes,
  birthplace: words,
  religion: z.preprocess((value) => (typeof value === "string" ? (anyAtAll(value) || isUnknownFaith(value) ? undefined : (faithOf(value) ?? value)) : absent(value)), z.enum(FAITH_NAMES, { error: `Chỉ lọc được người đang ghi một tôn giáo: ${Object.values(SPOKEN_FAITH).join(", ")}. Tôn giáo cần ghi mới thì để trong set, không để trong group.` }).optional()),
  branch: words,
  lacks: z.preprocess(absent, z.enum(Object.keys(LACKS) as [string, ...string[]]).optional()),
});
export type Group = z.infer<typeof groupFields>;

const text = (description: string) => ({ type: "string", description });
/** The same for every tool that takes a group; conditions add up. */
export const GROUP_PARAMETERS = {
  names: { type: "array", items: { type: "string" }, description: "Chỉ những người có tên này" },
  descendants_of: text("Con cháu trực hệ của người này, mọi đời"),
  children_of: text("Chỉ các con của người này (một đời), không cần biết đời thứ mấy"),
  siblings_of: text("Anh chị em ruột của người này (cùng cha hoặc mẹ), không tính chính người đó"),
  ancestors_of: text("Cha mẹ, ông bà, tổ tiên trực hệ của người này"),
  include_self: { type: "boolean", description: "Tính cả chính người đó, mặc định true" },
  include_spouses: { type: "boolean", description: "Tính cả dâu, rể (vợ chồng của những người đó), mặc định false" },
  generation: { type: "integer", description: "Đời thứ mấy" },
  to_generation: { type: "integer", description: "Đến đời thứ mấy, khi hỏi nhiều đời liền nhau" },
  gender: { type: "string", enum: ["male", "female"] },
  living: { type: "boolean", description: "true: còn sống, false: đã mất" },
  birthplace: text("Một phần nơi sinh"),
  religion: text("Đang ghi tôn giáo này, ví dụ Công giáo"),
  branch: text("Tên chi, nhánh"),
  lacks: { type: "string", enum: Object.keys(LACKS), description: "Chưa ghi điều này" },
};

const closed = (starts: string[], links: Link[], up: boolean): Set<string> => {
  const next = new Map<string, string[]>();
  for (const { type, person_a, person_b } of links) {
    if (!CHILD_TYPES.includes(type)) continue;
    const [from, to] = up ? [person_b, person_a] : [person_a, person_b];
    next.set(from, [...(next.get(from) ?? []), to]);
  }
  const found = new Set(starts);
  for (const id of found) for (const other of next.get(id) ?? []) found.add(other);
  return found;
};

export interface Branch {
  id: string;
  name: string;
}
/** The branch of that name, or what to tell the model. */
export function branchNamed(name: string, branches: Branch[]): Branch | string {
  const plain = plainWords(name).join(" ");
  const exact = branches.filter((branch) => plainWords(branch.name).join(" ") === plain);
  const found = exact.length ? exact : branches.filter((branch) => plainWords(branch.name).join(" ").includes(plain));
  if (found.length === 1) return found[0];
  const all = branches.map((branch) => branch.name).join(", ");
  return found.length ? `Có ${found.length} chi, nhánh tên ${name}: ${found.map((branch) => branch.name).join(", ")}.` : `Không có chi, nhánh ${name}. ${all ? `Đang có: ${all}.` : "Dòng họ chưa lập chi, nhánh nào."}`;
}

/** The one person of that name, or what to tell the model. */
export function onlyOne(name: string, family: Family, context: Pointers & { hideLiving?: boolean }): KnownPerson | string {
  const found = peopleMeant(name, family.persons, context);
  if (found.length === 1) return found[0];
  if (!found.length) return `Không có ai tên ${name}.`;
  const told = (person: KnownPerson) => `${markOf(person)} ${context.hideLiving && isLiving(person) ? "người còn sống" : context.hideLiving ? person.full_name : `${person.full_name} (${describe(person, family)})`}`;
  return `Có ${found.length} người tên ${name}. Hãy hỏi người dùng là ai, rồi dùng mã # thay cho tên: ${found.slice(0, 8).map(told).join("; ")}.`;
}

/** why, when nobody is left: what each condition found by itself. */
export type Chosen = { people: KnownPerson[]; why?: string; error?: undefined } | { error: string; people?: undefined; why?: undefined };

/** Everybody the conditions fit. A name that could be several people is an error: nobody is guessed. */
export function choose(group: Group, family: Family, context: Pointers & { hideLiving?: boolean }, branches: Branch[]): Chosen {
  const { persons, links } = family;
  const one = (name: string) => onlyOne(name, family, context);
  let allowed: Set<string> | null = null;
  // What each condition on who is meant found by itself, to tell why nobody is left.
  const found: string[] = [];
  const only = (ids: Set<string>, said: string) => {
    found.push(`${said}: ${ids.size} người`);
    allowed = allowed ? new Set([...allowed].filter((id) => ids.has(id))) : ids;
  };
  for (const [name, up] of [[group.descendants_of, false], [group.ancestors_of, true]] as const) {
    if (!name) continue;
    const root = one(name);
    if (typeof root === "string") return { error: root };
    const line = closed([root.id], links, up);
    if (group.include_self === false) line.delete(root.id);
    if (group.include_spouses) {
      const blood = new Set(line);
      for (const { type, person_a, person_b } of links) {
        if (!MARRIAGE_TYPES.includes(type)) continue;
        if (blood.has(person_a)) line.add(person_b);
        if (blood.has(person_b)) line.add(person_a);
      }
      if (group.include_self === false) line.delete(root.id);
    }
    only(line, up ? `tổ tiên của ${name}` : `con cháu của ${name}`);
  }
  const childrenOf = (ids: Set<string>) => new Set(links.filter(({ type, person_a }) => CHILD_TYPES.includes(type) && ids.has(person_a)).map(({ person_b }) => person_b));
  const withSpouses = (ids: Set<string>) => {
    if (!group.include_spouses) return ids;
    const all = new Set(ids);
    for (const { type, person_a, person_b } of links) {
      if (!MARRIAGE_TYPES.includes(type)) continue;
      if (ids.has(person_a)) all.add(person_b);
      if (ids.has(person_b)) all.add(person_a);
    }
    return all;
  };
  if (group.children_of) {
    const parent = one(group.children_of);
    if (typeof parent === "string") return { error: parent };
    only(withSpouses(childrenOf(new Set([parent.id]))), `các con của ${group.children_of}`);
  }
  if (group.siblings_of) {
    const person = one(group.siblings_of);
    if (typeof person === "string") return { error: person };
    const parents = new Set(links.filter(({ type, person_b }) => CHILD_TYPES.includes(type) && person_b === person.id).map(({ person_a }) => person_a));
    const siblings = childrenOf(parents);
    siblings.delete(person.id);
    only(withSpouses(siblings), `anh chị em của ${group.siblings_of}`);
  }
  if (group.names?.length) {
    const ids = new Set<string>();
    const wrong: string[] = [];
    for (const name of group.names) {
      const found = one(name);
      if (typeof found === "string") wrong.push(found);
      else ids.add(found.id);
    }
    if (wrong.length) return { error: wrong.join(" ") };
    only(ids, `những người được kể tên`);
  }
  const branch = group.branch ? branchNamed(group.branch, branches) : null;
  if (typeof branch === "string") return { error: branch };
  const generations = group.generation || group.to_generation ? generationsOf(persons, links) : null;
  const place = plainWords(group.birthplace ?? "").join(" ");
  const [from, to] = [group.generation ?? 1, group.to_generation ?? group.generation ?? 100];
  const tests: Array<[string, (person: KnownPerson) => boolean]> = [];
  if (generations) tests.push([from === to ? `đời ${from}` : `đời ${from} đến ${to}`, (person) => { const generation = generations.get(person.id); return generation !== undefined && generation >= from && generation <= to; }]);
  if (group.gender) tests.push([group.gender === "male" ? "nam" : "nữ", (person) => person.gender === group.gender]);
  if (group.living !== undefined) tests.push([group.living ? "còn sống" : "đã mất", (person) => isLiving(person) === group.living]);
  if (place) tests.push([`nơi sinh có "${group.birthplace}"`, (person) => plainWords(person.place_of_birth ?? "").join(" ").includes(place)]);
  if (group.religion) tests.push([`đang ghi ${SPOKEN_FAITH[group.religion] ?? group.religion}`, (person) => person.religion === group.religion]);
  if (branch) tests.push([`thuộc ${branch.name}`, (person) => person.branch_id === branch.id]);
  if (group.lacks) tests.push([`chưa ghi ${group.lacks}`, LACKS[group.lacks]]);
  const among = allowed as Set<string> | null;
  const people = persons.filter((person) => (!among || among.has(person.id)) && tests.every(([, test]) => test(person)));
  if (people.length || (!found.length && tests.length < 2)) return { people };
  // Nobody fits all: say what each condition leaves, so the call can be put right.
  const base = among ? persons.filter((person) => among.has(person.id)) : persons;
  const told = [
    ...found,
    ...(found.length > 1 ? [`cả ${found.length} điều kiện trên cùng lúc: ${base.length} người`] : []),
    ...tests.map(([said, test]) => `${among ? "trong số đó " : ""}${said}: ${base.filter(test).length} người`),
  ];
  const generationsSeen = generations && base.length ? [...new Set(base.map((person) => generations.get(person.id)).filter((value) => value !== undefined))].sort((a, b) => a! - b!) : [];
  return {
    people: [],
    why: `Không có ai hợp đủ mọi điều kiện. ${told.join("; ")}.${generationsSeen.length ? ` Những người này ở đời ${generationsSeen.join(", ")}.` : ""} Bỏ điều kiện người dùng không nói (như đời hay chưa ghi) rồi gọi lại.`,
  };
}

/** Whether anything was said about who is meant; without it a change would reach the whole family. */
export const isNarrowed = ({ include_self: _self, include_spouses: _spouses, ...rest }: Group) => Object.values(rest).some((value) => (Array.isArray(value) ? value.length > 0 : value !== undefined));
