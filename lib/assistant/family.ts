import { type Link, relativesOf } from "@/lib/kinship/links";
import { plainWords } from "@/lib/places/vietnam";
import type { PersonNode } from "@/utils/kinshipHelpers";

/** What the assistant may read of a person. */
export interface KnownPerson extends PersonNode {
  other_names: string | null;
  place_of_birth: string | null;
  birth_month: number | null;
  birth_day: number | null;
  death_year: number | null;
  death_month: number | null;
  death_day: number | null;
  lunar_death_year: number | null;
  lunar_death_month: number | null;
  lunar_death_day: number | null;
  lunar_death_is_leap_month: boolean;
  is_deceased: boolean;
  branch_id: string | null;
  religion?: string | null;
  saint_name?: string | null;
  occupation_detail?: string | null;
}

export const PERSON_COLUMNS =
  "id, full_name, gender, birth_year, birth_month, birth_day, birth_order, generation, is_in_law, is_deceased, death_year, death_month, death_day, lunar_death_year, lunar_death_month, lunar_death_day, lunar_death_is_leap_month, other_names, place_of_birth, branch_id, religion, saint_name, occupation_detail";

export interface Family {
  persons: KnownPerson[];
  links: Link[];
}

/** How somebody speaks of themselves, and of the person whose page is open. */
const MYSELF = new Set(["toi", "minh", "ban than", "ban than toi", "me", "myself", "i"]);
const THIS_ONE = new Set(["nguoi nay", "nguoi do", "ho so nay", "this person"]);

export interface Pointers {
  /** The person the asker is in this family. */
  me?: string | null;
  /** The person whose page is open. */
  viewing?: string | null;
}

/** Whom a name means, also "tôi" and "người này". */
export function peopleMeant(name: string, persons: KnownPerson[], { me, viewing }: Pointers): KnownPerson[] {
  const plain = plainWords(name.slice(0, 200)).join(" ");
  // A person the tools told of, by the mark they gave.
  const mark = /^#([0-9a-z]{2,8})$/i.exec(name.trim())?.[1].toLowerCase();
  if (mark) return persons.filter((person) => person.id.startsWith(mark));
  const id = MYSELF.has(plain) || name.trim() === "我" ? me : THIS_ONE.has(plain) || name.trim() === "此人" ? viewing : undefined;
  if (id !== undefined) return persons.filter((person) => person.id === id);
  // "Nguyễn Văn An (1930)", as lists write it.
  const dated = /^(.*\p{L})[\s,(]+(?:sinh\s+)?(?:năm\s+)?(\d{3,4})\)?$/iu.exec(name.trim());
  if (!dated) return peopleNamed(name, persons);
  const named = peopleNamed(dated[1], persons);
  const born = named.filter((person) => person.birth_year === Number(dated[2]));
  return born.length ? born : named;
}

/** Points at one person among others of the same name. */
export const markOf = ({ id }: { id: string }) => `#${id.slice(0, 8)}`;

/** An honorific before the name is how people speak, not a part of the name. */
const TITLES = new Set(["cu", "ong", "ba", "bac", "chu", "co", "di", "cau", "mo", "thim", "anh", "chi", "em", "chau", "to", "ky"]);

/** Best matches first: the whole name, then names that hold every word. Accents may be left out. */
export function peopleNamed(name: string, persons: KnownPerson[]): KnownPerson[] {
  let wanted = plainWords(name.slice(0, 200));
  if (!wanted.length) return [];
  const found = (words: string[]) => {
    const exact = persons.filter((person) => plainWords(person.full_name).join(" ") === words.join(" "));
    // Written with its accents, a name picks out the one spelled the same.
    const spelled = exact.filter((person) => name.normalize("NFC").toLocaleLowerCase("vi").endsWith(person.full_name.normalize("NFC").trim().toLocaleLowerCase("vi")));
    if (spelled.length) return spelled;
    if (exact.length) return exact;
    return persons.filter((person) => {
      const have = plainWords(`${person.full_name} ${person.other_names ?? ""}`);
      return words.every((word) => have.includes(word));
    });
  };
  let people = found(wanted);
  while (!people.length && wanted.length > 1 && TITLES.has(wanted[0])) {
    wanted = wanted.slice(1);
    people = found(wanted);
  }
  return people;
}

const years = ({ birth_year, death_year, is_deceased }: KnownPerson) =>
  birth_year || death_year ? `${birth_year ?? "?"} – ${death_year ?? (is_deceased ? "?" : "")}`.trim() : null;

/** Tells people of the same name apart: "1920 – 1988, đời 3, con của Nguyễn Văn Tổ". */
export function describe(person: KnownPerson, { persons, links }: Family): string {
  const { parents, spouses } = relativesOf(person.id, persons, links);
  return [
    years(person),
    person.generation != null && `đời ${person.generation}`,
    parents.length > 0 && `con của ${parents.map((parent) => parent.person.full_name).join(" và ")}`,
    parents.length === 0 && spouses.length > 0 && `vợ/chồng ${spouses.map((spouse) => spouse.person.full_name).join(", ")}`,
  ]
    .filter(Boolean)
    .join(", ");
}

export const isLiving = (person: KnownPerson) => !person.is_deceased && !person.death_year;
