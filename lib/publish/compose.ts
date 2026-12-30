/** Lays out a genealogy as a book, a list or a tree. Pure arithmetic: no DOM, no React. */
import type { Person, Relationship } from "@/types";
import { buildTree, defaultRoot, type TreeNode, years } from "@/lib/tree/layout";
import { familyOrder, withGenerations } from "@/lib/tree/generations";
import { MARRIAGE_TYPES } from "@/lib/kinship/links";
import { type AdjacencyLists, buildAdjacencyLists } from "@/utils/treeHelpers";
import { clip, type Mark, type Measure, place, type Sheet, wrap } from "./sheet";

export const KINDS = ["book", "tree", "list"] as const;
export type Kind = (typeof KINDS)[number];

/** Upright paper in millimetres, and the size of ordinary text on it. */
const PAPERS = {
  phone: { width: 90, height: 160, text: 4.1, margin: 7 },
  screen: { width: 144, height: 256, text: 4.6, margin: 12 },
  a5: { width: 148, height: 210, text: 3.5, margin: 14 },
  a4: { width: 210, height: 297, text: 4, margin: 18 },
  a3: { width: 297, height: 420, text: 5.2, margin: 22 },
  a2: { width: 420, height: 594, text: 5.2, margin: 15 },
  a1: { width: 594, height: 841, text: 5.2, margin: 18 },
  a0: { width: 841, height: 1189, text: 5.2, margin: 20 },
} as const;
type Paper = keyof typeof PAPERS;

/** `fit` is one page as large as the tree, `tiles` are A4 sheets to be glued together. */
export type Format = Paper | "fit" | "tiles";

export const FORMATS: Record<Kind, Format[]> = {
  book: ["phone", "screen", "a5", "a4", "a3"],
  list: ["phone", "screen", "a5", "a4", "a3"],
  tree: ["fit", "tiles", "a4", "a3", "a2", "a1", "a0"],
};

export const THEMES = {
  classic: { paper: "#fbf5e6", ink: "#3b2a1a", soft: "#7a6244", main: "#8e1b1b", accent: "#b98a2f", band: "#f1e4c4" },
  jade: { paper: "#ffffff", ink: "#1c1917", soft: "#57534e", main: "#0f766e", accent: "#b45309", band: "#e6f4f1" },
  plain: { paper: "#ffffff", ink: "#000000", soft: "#444444", main: "#000000", accent: "#777777", band: "#eeeeee" },
} as const;
export type Theme = keyof typeof THEMES;

/** How the contents are laid out and which of them are printed. */
export interface Layout {
  /** Size of the letters, where 1 is ordinary. */
  textScale: number;
  /** Columns of the book; narrow paper always has one. */
  columns: 1 | 2;
  /** Every generation starts on a page of its own. */
  freshPages: boolean;
  /** Printed after the cover of a book or a list. */
  preface: string;
  withYears: boolean;
  withOtherNames: boolean;
  withParents: boolean;
  withChildren: boolean;
  withPlaces: boolean;
  /** Width of a box in the tree in millimetres. */
  boxWidth: number;
  /** Room between the boxes, where 1 is ordinary. */
  spacing: number;
  /** Children without children of their own stand below each other. */
  stacked: boolean;
  /** The name of the genealogy above the title. */
  withFamilyName: boolean;
}

export const LAYOUT: Layout = {
  textScale: 1,
  columns: 1,
  freshPages: false,
  preface: "",
  withYears: true,
  withOtherNames: true,
  withParents: true,
  withChildren: true,
  withPlaces: true,
  boxWidth: 38,
  spacing: 1,
  stacked: true,
  withFamilyName: true,
};

export interface PublishOptions extends Layout {
  kind: Kind;
  format: Format;
  landscape: boolean;
  theme: Theme;
  /** Everybody, one branch, or a person with all descendants. */
  scope: { type: "all" } | { type: "branch" | "person"; id: string };
  title: string;
  subtitle: string;
  genFrom: number | null;
  genTo: number | null;
  withSpouses: boolean;
  /** Leaves out the birth year of the living. */
  hideLiving: boolean;
  /** Anniversaries of death in the book and the list. */
  withAnniversaries: boolean;
}

export type PublishedPerson = Pick<
  Person,
  | "id" | "full_name" | "gender" | "birth_year" | "death_year" | "is_deceased" | "is_in_law" | "generation" | "birth_order" | "branch_id"
  | "lunar_death_day" | "lunar_death_month" | "place_of_birth"
> & {
  birth_month?: number | null;
  birth_day?: number | null;
  death_month?: number | null;
  death_day?: number | null;
  other_names?: string | null;
  /** The cemetery or place where they lie. */
  resting_place?: string | null;
};
export type PublishedLink = Pick<Relationship, "type" | "person_a" | "person_b" | "marriage_order">;

type Words = (key: string, values?: Record<string, string | number>) => string;

export interface Source {
  persons: PublishedPerson[];
  links: PublishedLink[];
  familyName?: string;
  /** Printed under the date on the cover. */
  date: string;
  /** Rows of a QR code that opens the shared tree. */
  code: { rows: boolean[][]; address: string } | null;
}

export interface Publication {
  sheets: Sheet[];
  /** How many people are in it. */
  people: number;
  /** Size of the names in the tree in millimetres; null for a book or a list. */
  textSize: number | null;
  /** How many of those asked for have no place in the tree, because no link leads to them. */
  leftOut: number;
}

interface Entry {
  person: PublishedPerson;
  generation: number | null;
}

interface Family {
  persons: Map<string, PublishedPerson>;
  adj: AdjacencyLists;
  parents: Map<string, PublishedPerson[]>;
  places: Map<string, { order: number }>;
}

const CHILD = new Set(["biological_child", "adopted_child", "parent_child"]);

function readFamily({ persons: given, links }: Source): Family {
  const persons = withGenerations(given, links);
  const map = new Map(persons.map((person) => [person.id, person]));
  // The helpers are written for complete persons, but look only at what is here.
  const adj = buildAdjacencyLists(links as Relationship[], map as unknown as Map<string, Person>);
  const parents = new Map<string, PublishedPerson[]>();
  for (const { type, person_a, person_b } of links) {
    const parent = map.get(person_a);
    if (CHILD.has(type) && parent) parents.set(person_b, [...(parents.get(person_b) ?? []), parent].sort((a, b) => Number(a.gender === "female") - Number(b.gender === "female")));
  }
  return { persons: map, adj, parents, places: familyOrder(persons, links) };
}

/** Who the tree of a scope starts from. */
function rootOf(persons: Map<string, PublishedPerson>, links: PublishedLink[], scope: PublishOptions["scope"]): string | null {
  const within = scope.type === "branch" ? [...persons.values()].filter(({ branch_id }) => branch_id === scope.id) : [...persons.values()];
  // The parents of the head of a branch are not in it, and do not count here.
  const inside = new Set(within.map(({ id }) => id));
  return scope.type === "person" ? scope.id : defaultRoot(within, links.filter(({ person_a, person_b }) => inside.has(person_a) && inside.has(person_b)) as Relationship[]);
}

/** The couple a publication is about: the husband first, whichever of them the tree starts from. */
export function headCouple({ persons: given, links }: Pick<Source, "persons" | "links">, scope: PublishOptions["scope"]): PublishedPerson[] {
  const persons = new Map(given.map((person) => [person.id, person]));
  const root = persons.get(rootOf(persons, links, scope) ?? "");
  if (!root) return [];
  const [spouse] = links
    .filter(({ type, person_a, person_b }) => MARRIAGE_TYPES.includes(type) && (person_a === root.id || person_b === root.id))
    .sort((a, b) => (a.marriage_order ?? 99) - (b.marriage_order ?? 99))
    .flatMap(({ person_a, person_b }) => persons.get(person_a === root.id ? person_b : person_a) ?? []);
  if (!spouse) return [root];
  return root.gender === "female" && spouse.gender === "male" ? [spouse, root] : [root, spouse];
}

function treeOf({ persons, adj }: Family, links: PublishedLink[], options: PublishOptions): TreeNode[] {
  const root = rootOf(persons, links, options.scope);
  if (!root) return [];
  return buildTree(root, persons as unknown as Map<string, Person>, adj, {
    hideRes: !options.withSpouses,
    hideDau: !options.withSpouses,
    hideMales: false,
    hideFemales: false,
    genFrom: options.genFrom,
    genTo: options.genTo,
  });
}

/** Who is in a book or a list, by generation and then as they stand in the family. */
function entriesOf(family: Family, links: PublishedLink[], options: PublishOptions): Entry[] {
  if (options.scope.type === "person") {
    const entries: Entry[] = [];
    let level = treeOf(family, links, options);
    const seen = new Set<string>();
    while (level.length) {
      for (const { person, spouses, generation } of level) {
        for (const member of [person, ...spouses]) {
          if (seen.has(member.id)) continue;
          seen.add(member.id);
          entries.push({ person: member, generation });
        }
      }
      level = level.flatMap(({ children }) => children);
    }
    return entries.sort((a, b) => (a.generation ?? 0) - (b.generation ?? 0));
  }
  const { scope, genFrom, genTo } = options;
  return [...family.persons.values()]
    .filter((person) => scope.type === "all" || person.branch_id === scope.id)
    .filter((person) => options.withSpouses || !person.is_in_law)
    .filter(({ generation }) => (genFrom === null || (generation ?? 0) >= genFrom) && (genTo === null || (generation ?? Infinity) <= genTo))
    .sort(
      (a, b) =>
        // The children of the eldest first, eldest first, and couples together.
        (a.generation ?? 999) - (b.generation ?? 999) || family.places.get(a.id)!.order - family.places.get(b.id)!.order,
    )
    .map((person) => ({ person, generation: person.generation }));
}

const lifetime = (person: PublishedPerson, options: PublishOptions) =>
  !options.withYears || (!person.is_deceased && !person.death_year && options.hideLiving) ? "" : years(person).replaceAll(" ", "\u00a0");

export function compose(source: Source, options: PublishOptions, measure: Measure, words: Words): Publication {
  const family = readFamily(source);
  if (options.kind === "tree") return composeTree(family, source, options, measure, words);
  const entries = entriesOf(family, source.links, options);
  const pages = new Pages(options, measure);
  cover(pages, source, entries, words);
  if (options.preface.trim()) preface(pages, options.preface, words);
  if (options.kind === "book") writeBook(pages, family, entries, words);
  else writeList(pages, family, entries, words);
  if (source.code) codePage(pages, source.code, words);
  return { sheets: pages.finish(words), people: entries.length, textSize: null, leftOut: 0 };
}

/** Writes from top to bottom and starts a new page when the present one is full. */
class Pages {
  readonly sheets: Sheet[] = [];
  readonly colors: (typeof THEMES)[Theme];
  readonly width: number;
  readonly height: number;
  readonly margin: number;
  readonly text: number;
  readonly columns: number;
  column = 0;
  y = 0;
  /** What to repeat at the top of a page that goes on with a chapter. */
  onNewPage: (() => void) | null = null;
  /** A heading with nothing below it yet: where it starts, and how to write it again. */
  lonely: { marks: number; write: () => void } | null = null;

  constructor(readonly options: PublishOptions, readonly measure: Measure) {
    const paper = PAPERS[options.format in PAPERS ? (options.format as Paper) : "a4"];
    const lying = options.format === "screen" ? true : options.format === "phone" ? false : options.landscape;
    this.width = lying ? paper.height : paper.width;
    this.height = lying ? paper.width : paper.height;
    this.margin = paper.margin;
    this.text = paper.text * options.textScale;
    this.columns = options.kind === "book" && this.width - this.margin * 2 > 110 ? options.columns : 1;
    this.colors = THEMES[options.theme];
  }

  /** Width of a column. */
  get inner() {
    return (this.width - this.margin * 2 - this.gutter * (this.columns - 1)) / this.columns;
  }
  get gutter() {
    return this.text * 2;
  }
  /** Where the column begins. */
  get left() {
    return this.margin + this.column * (this.inner + this.gutter);
  }
  get bottom() {
    return this.height - this.margin - this.text * 1.6;
  }

  add(...marks: Mark[]) {
    this.sheets[this.sheets.length - 1].marks.push(...marks);
  }

  newPage() {
    this.sheets.push({ width: this.width, height: this.height, marks: [{ kind: "rect", x: 0, y: 0, width: this.width, height: this.height, fill: this.colors.paper }] });
    this.y = this.margin;
    this.column = 0;
  }

  /** The next column, or a new page after the last. */
  next() {
    if (this.column + 1 >= this.columns) return this.newPage();
    this.column++;
    this.y = this.margin;
  }

  /** Makes sure that this much fits below. */
  need(height: number) {
    const { lonely } = this;
    this.lonely = null;
    if (this.y + height <= this.bottom) return;
    // A heading does not stay behind at the bottom of a page.
    if (lonely) this.sheets[this.sheets.length - 1].marks.length = lonely.marks;
    this.next();
    (lonely?.write ?? this.onNewPage)?.();
  }

  line(text: string, { size = this.text, color = this.colors.ink as string, bold = false, x = this.left, align }: { size?: number; color?: string; bold?: boolean; x?: number; align?: "center" | "right" } = {}) {
    this.add({ kind: "text", x, y: this.y + size, text, size, color, bold, align });
  }

  heading(text: string) {
    const size = this.text * 1.35;
    const height = size * 2;
    this.add(
      { kind: "rect", x: this.left, y: this.y, width: this.inner, height, fill: this.colors.main, radius: 0.8 },
      { kind: "text", x: this.left + this.inner / 2, y: this.y + height / 2 + size * 0.36, text: clip(text, this.inner - 4, size, this.measure, true), size, color: "#ffffff", bold: true, align: "center" },
    );
    this.y += height + this.text;
  }

  /** Page numbers, on every page but the cover. */
  finish(words: Words): Sheet[] {
    const size = this.text * 0.75;
    this.sheets.forEach(({ marks }, index) => {
      if (index === 0) return;
      const y = this.height - this.margin * 0.75;
      const page = words("page", { page: index + 1, pages: this.sheets.length });
      marks.push(
        { kind: "text", x: this.width - this.margin, y, text: page, size, color: this.colors.soft, align: "right" },
        { kind: "text", x: this.margin, y, text: clip(this.options.title, this.width - this.margin * 2 - this.measure(page, size) - 4, size, this.measure), size, color: this.colors.soft },
      );
    });
    return this.sheets;
  }
}

/** A frame whose corners turn inwards, as on old genealogies. */
function frame(width: number, height: number, inset: number, colors: (typeof THEMES)[Theme]): Mark[] {
  const turn = Math.min(Math.min(width, height) * 0.07, inset * 2.4);
  const step = turn / 3;
  const corner = (sx: number, sy: number): Array<[number, number]> => {
    const at = (x: number, y: number): [number, number] => [sx > 0 ? inset + x : width - inset - x, sy > 0 ? inset + y : height - inset - y];
    return [at(0, turn * 1.6), at(0, 0), at(turn * 1.6, 0), at(turn * 1.6, step * 2), at(step, step * 2), at(step, step), at(step * 2, step), at(step * 2, turn * 1.6), at(0, turn * 1.6)];
  };
  const bold = Math.min(width, height) * 0.0055;
  return [
    { kind: "rect", x: inset, y: inset, width: width - inset * 2, height: height - inset * 2, stroke: colors.main, line: bold },
    { kind: "rect", x: inset + step, y: inset + step, width: width - (inset + step) * 2, height: height - (inset + step) * 2, stroke: colors.accent, line: bold / 2 },
    ...([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([sx, sy]): Mark => ({ kind: "path", points: corner(sx, sy), stroke: colors.main, line: bold })),
  ];
}

function lotus(x: number, y: number, size: number, color: string): Mark[] {
  return [-1, -0.5, 0, 0.5, 1].map((lean) => {
    const angle = lean * 1.05;
    const at = (along: number, aside: number): [number, number] => [
      x + (Math.sin(angle) * along + Math.cos(angle) * aside) * size,
      y - (Math.cos(angle) * along - Math.sin(angle) * aside) * size,
    ];
    const side = (sign: number) => [0.15, 0.35, 0.55, 0.75, 0.9].map((along) => at(along, sign * 0.2 * Math.sin(Math.PI * along ** 0.85)));
    return { kind: "path", points: [at(0, 0), ...side(1), at(1, 0), ...side(-1).reverse(), at(0, 0)], stroke: color, line: size * 0.045 };
  });
}

function cover(pages: Pages, { date, familyName }: Source, entries: Entry[], words: Words) {
  const { width, height, colors, options, measure, margin } = pages;
  // The cover is a picture of its own: larger letters inside do not change it.
  const text = pages.text / options.textScale;
  pages.newPage();
  pages.add(...frame(width, height, margin * 0.6, colors));
  const inner = width - margin * 3.4;
  const size = Math.min(text * 2.9, height * 0.09);
  const titles = wrap(options.title, inner, size, measure, true).slice(0, 4);
  let y = height * 0.42 - (titles.length * size * 1.3) / 2;
  const above = options.withFamilyName && familyName && familyName.trim() !== options.title.trim() ? wrap(familyName, inner, text * 1.3, measure).slice(0, 2) : [];
  y = Math.max(y, margin * 1.2 + size * 2.4 + above.length * text * 1.9);
  pages.add(...lotus(width / 2, y - size * 0.7 - above.length * text * 1.9, size * 1.7, colors.accent));
  above.forEach((line, index) =>
    pages.add({ kind: "text", x: width / 2, y: y - (above.length - 1 - index) * text * 1.9, text: line, size: text * 1.3, color: colors.soft, align: "center" }),
  );
  for (const title of titles) {
    y += size * 1.3;
    pages.add({ kind: "text", x: width / 2, y, text: title, size, color: colors.main, bold: true, align: "center" });
  }
  if (options.subtitle) {
    y += size * 0.5;
    for (const line of wrap(options.subtitle, inner, text * 1.3, measure).slice(0, 5)) {
      y += text * 1.9;
      pages.add({ kind: "text", x: width / 2, y, text: line, size: text * 1.3, color: colors.soft, align: "center" });
    }
  }
  const generations = new Set(entries.map(({ generation }) => generation).filter((generation) => generation !== null)).size;
  y = Math.max(y + text * 4, height * 0.72);
  for (const line of [words("coverCount", { people: entries.length, generations }), date]) {
    pages.add({ kind: "text", x: width / 2, y, text: line, size: text, color: colors.ink, align: "center" });
    y += text * 1.7;
  }
}

/** What the family wishes to say first; an empty line starts a paragraph. */
function preface(pages: Pages, said: string, words: Words) {
  const { text, measure } = pages;
  pages.newPage();
  pages.heading(words("preface"));
  for (const paragraph of said.trim().split("\n")) {
    for (const line of paragraph.trim() ? wrap(paragraph.trim(), pages.inner, text * 1.05, measure) : [""]) {
      pages.need(text * 1.6);
      if (line) pages.line(line, { size: text * 1.05 });
      pages.y += text * (line ? 1.6 : 0.8);
    }
    pages.y += text * 0.4;
  }
}

/** The people of each generation with a heading that comes back on every page. */
function chapters(pages: Pages, entries: Entry[], words: Words, write: (entry: Entry) => void, head?: () => void) {
  const generations = new Map<number | null, Entry[]>();
  for (const entry of entries) generations.set(entry.generation, [...(generations.get(entry.generation) ?? []), entry]);
  let first = true;
  for (const [generation, members] of generations) {
    const title = generation === null ? words("noGeneration") : words("generation", { number: generation });
    if (first || pages.options.freshPages) pages.newPage();
    else pages.y += pages.text;
    first = false;
    const start = () => {
      pages.heading(`${title} · ${words("peopleCount", { count: members.length })}`);
      head?.();
    };
    pages.lonely = { marks: pages.sheets[pages.sheets.length - 1].marks.length, write: start };
    start();
    pages.onNewPage = () => {
      pages.heading(words("continued", { title }));
      head?.();
    };
    members.forEach(write);
  }
  pages.onNewPage = null;
}

const names = (people: Array<{ full_name: string }>) => people.map(({ full_name }) => full_name).join(", ");

function anniversary({ lunar_death_day: day, lunar_death_month: month }: PublishedPerson) {
  return day && month ? `${day}/${month}` : null;
}

const day = (year: number | null | undefined, month: number | null | undefined, date: number | null | undefined) =>
  month && date ? [date, month, ...(year ? [year] : [])].join("/") : null;

/** Exact dates, of the dead only: the birthday of the living is nobody's business. */
function dates(person: PublishedPerson, words: Words) {
  if (!person.is_deceased) return null;
  const born = day(person.birth_year, person.birth_month, person.birth_day);
  const died = day(person.death_year, person.death_month, person.death_day);
  return [born && words("born", { date: born }), died && words("died", { date: died })].filter(Boolean).join(" · ") || null;
}

function writeBook(pages: Pages, { adj, parents }: Family, entries: Entry[], words: Words) {
  const { text, colors, measure, options } = pages;
  const indent = text * 1.6;
  chapters(pages, entries, words, ({ person }) => {
    const spouses = adj.spousesByPersonId.get(person.id)?.map(({ person: spouse }) => spouse) ?? [];
    const children = adj.childrenByPersonId.get(person.id) ?? [];
    const day = anniversary(person);
    const facts = [
      options.withOtherNames && person.other_names && words("otherNames", { names: person.other_names }),
      options.withYears && dates(person, words),
      options.withParents && parents.get(person.id)?.length && words("childOf", { names: names(parents.get(person.id)!) }),
      options.withSpouses && spouses.length && words(person.gender === "female" ? "husband" : "wife", { names: names(spouses) }),
      options.withChildren && children.length && words("children", { count: children.length, names: names(children) }),
      options.withAnniversaries && person.is_deceased && day && words("anniversary", { day }),
      options.withPlaces && person.is_deceased && person.place_of_birth && words("origin", { place: person.place_of_birth }),
      options.withPlaces && person.is_deceased && person.resting_place && words("restsAt", { place: person.resting_place }),
    ].filter((fact): fact is string => Boolean(fact));

    const size = text * 1.12;
    const life = lifetime(person, options);
    const lifeWidth = life ? measure(life, text) + text : 0;
    const title = wrap(person.full_name, pages.inner - indent - lifeWidth, size, measure, true);
    const lines = facts.flatMap((fact) => wrap(fact, pages.inner - indent, text, measure));
    // A person is not torn apart, unless there are more children than a page has lines.
    const height = title.length * size * 1.4 + lines.length * text * 1.42 + text * 0.9;
    pages.need(Math.min(height, (pages.bottom - pages.margin) * 0.6));
    pages.add({ kind: "rect", x: pages.left, y: pages.y + size * 0.2, width: text * 0.5, height: size, fill: person.is_in_law ? colors.accent : colors.main });
    title.forEach((line, index) => {
      pages.line(line, { size, bold: true, x: pages.left + indent });
      if (index === 0 && life) pages.line(life, { x: pages.left + pages.inner, align: "right", color: colors.soft });
      pages.y += size * 1.4;
    });
    for (const line of lines) {
      pages.need(text * 1.42);
      pages.line(line, { x: pages.left + indent, color: colors.soft });
      pages.y += text * 1.42;
    }
    pages.y += text * 0.9;
  });
}

/** Columns side by side over the whole width, in proportion to what each needs. */
function shares(wanted: Array<[key: string, width: number] | false>) {
  const columns = wanted.filter((column) => column !== false);
  const gap = 0.01;
  const full = columns.reduce((sum, [, width]) => sum + width, 0);
  const room = 1 - gap * (columns.length - 1);
  let at = 0;
  return columns.map(([key, share]) => {
    const column = { key, at, width: (share / full) * room };
    at += column.width + gap;
    return column;
  });
}

function writeList(pages: Pages, { adj, parents }: Family, entries: Entry[], words: Words) {
  const { text, colors, measure, options, inner, margin } = pages;
  const size = text * 0.95;
  const day = options.withAnniversaries;
  /** A phone has room for the name and the years only; the rest goes below. */
  const narrow = inner < 100;
  // Years do not break into lines; large letters take the room from the others.
  const life = measure("0000\u00a0–\u00a00000", size) / inner;
  const columns = narrow
    ? shares([["name", 0.66], options.withYears && ["years", Math.max(0.32, (life * 0.66) / (0.97 - life))]])
    : shares([
        ["name", 0.26],
        options.withYears && ["years", Math.max(0.2, (life * 0.76) / (0.95 - life))],
        options.withParents && ["parents", 0.2],
        options.withSpouses && ["spouses", 0.2],
        day && ["anniversaryShort", 0.1],
      ]);
  const head = () => {
    for (const { key, at, width } of columns) {
      pages.line(clip(words(`column.${key}`), width * inner, size * 0.9, measure, true), { size: size * 0.9, bold: true, x: margin + at * inner, color: colors.main });
    }
    pages.y += size * 1.8;
  };
  let row = 0;
  chapters(
    pages,
    entries,
    words,
    ({ person }) => {
      const cells: Record<string, string> = {
        name: person.full_name,
        years: lifetime(person, options),
        parents: names(parents.get(person.id)?.slice(0, 1) ?? []),
        spouses: names(adj.spousesByPersonId.get(person.id)?.map(({ person: spouse }) => spouse) ?? []),
        anniversaryShort: person.is_deceased ? (anniversary(person) ?? "") : "",
      };
      const wrapped = columns.map(({ key, width }) => (cells[key] ? wrap(cells[key], width * inner, size, measure, key === "name") : []));
      const below = narrow
        ? [options.withParents && cells.parents && words("childOf", { names: cells.parents }), day && cells.anniversaryShort && words("anniversary", { day: cells.anniversaryShort })]
            .filter((line): line is string => Boolean(line))
            .flatMap((line) => wrap(line, inner, size * 0.88, measure))
        : [];
      const step = size * 1.35;
      const height = (Math.max(1, ...wrapped.map(({ length }) => length)) + below.length) * step + size * 0.5;
      pages.need(height);
      if (row++ % 2 === 0) pages.add({ kind: "rect", x: margin - 1, y: pages.y, width: inner + 2, height, fill: colors.band });
      const top = pages.y + size * 0.15;
      wrapped.forEach((lines, index) =>
        lines.forEach((line, number) => {
          pages.y = top + number * step;
          pages.line(line, { size, x: margin + columns[index].at * inner, bold: index === 0, color: index === 0 ? colors.ink : colors.soft });
        }),
      );
      const deep = Math.max(1, ...wrapped.map(({ length }) => length));
      below.forEach((line, number) => {
        pages.y = top + (deep + number) * step;
        pages.line(line, { size: size * 0.88, color: colors.soft });
      });
      pages.y = top - size * 0.15 + height;
    },
    head,
  );
}

function codePage(pages: Pages, { rows, address }: NonNullable<Source["code"]>, words: Words) {
  const { width, height, text, colors, measure, inner } = pages;
  pages.newPage();
  const size = Math.min(width, height) * 0.45;
  const cell = size / rows.length;
  const [left, top] = [(width - size) / 2, (height - size) / 2 - text];
  let y = top - text * 1.6;
  for (const line of wrap(words("codeHint"), inner, text, measure).reverse()) {
    pages.add({ kind: "text", x: width / 2, y, text: line, size: text, color: colors.ink, align: "center" });
    y -= text * 1.5;
  }
  pages.add({ kind: "rect", x: left - cell * 3, y: top - cell * 3, width: size + cell * 6, height: size + cell * 6, fill: "#ffffff" });
  rows.forEach((row, index) => {
    // Neighbouring squares are drawn as one.
    for (let start = 0; start < row.length; start++) {
      if (!row[start]) continue;
      let end = start;
      while (row[end + 1]) end++;
      pages.add({ kind: "rect", x: left + start * cell, y: top + index * cell, width: (end - start + 1) * cell, height: cell * 1.02, fill: "#000000" });
      start = end;
    }
  });
  pages.add({ kind: "text", x: width / 2, y: top + size + cell * 3 + text * 1.5, text: clip(address, inner, text * 0.75, measure), size: text * 0.75, color: colors.soft, align: "center" });
}

// ---- The tree on one large sheet -------------------------------------------

const LINES = ["#0f766e", "#b45309", "#7c3aed", "#be123c", "#0369a1", "#4d7c0f", "#a21caf", "#c2410c"];

interface Block {
  width: number;
  /** Where the box of the person is, from the left. */
  center: number;
  draw: (x: number, y: number, marks: Mark[]) => void;
}

function composeTree(family: Family, { links, date, familyName }: Source, options: PublishOptions, measure: Measure, words: Words): Publication {
  const tops = treeOf(family, links, options);
  const colors = THEMES[options.theme];
  const BOX = options.boxWidth;
  const GAP = 5 * options.spacing;
  const LEVEL = 13 * options.spacing;
  const NAME = 3.6 * options.textScale;
  const SMALL = 2.8 * options.textScale;
  let people = 0;
  const { scope } = options;
  const reached = new Set<string>();
  const walk = ({ person, spouses, children }: TreeNode) => {
    for (const { id } of [person, ...spouses]) reached.add(id);
    children.forEach(walk);
  };
  if (scope.type !== "person") treeOf(family, links, { ...options, genFrom: null, genTo: null, withSpouses: true }).forEach(walk);
  const leftOut = scope.type === "person" ? 0 : [...family.persons.values()].filter(({ id, branch_id }) => (scope.type === "all" || branch_id === scope.id) && !reached.has(id)).length;

  const look = (node: TreeNode) => {
    const name = wrap(node.person.full_name, BOX - 5, NAME, measure, true).slice(0, 3);
    const life = lifetime(node.person, options);
    const spouses = node.spouses.flatMap((spouse) => {
      const span = lifetime(spouse, options);
      const kind = words(spouse.gender === "female" ? "wifeShort" : "husbandShort");
      return wrap(`${kind}: ${spouse.full_name}${span ? ` (${span})` : ""}`, BOX - 5, SMALL, measure).slice(0, 3);
    });
    const height = 3 + name.length * NAME * 1.25 + (life ? SMALL * 1.35 : 0) + (spouses.length ? spouses.length * SMALL * 1.3 + 1.2 : 0);
    return { name, life, spouses, height };
  };

  // Every generation stands on one line, as deep as its tallest box.
  const depths: number[] = [];
  const first = Math.min(...tops.map(({ generation }) => generation));
  const isStack = ({ children }: TreeNode) => options.stacked && children.length > 1 && children.every((child) => !child.children.length);
  const measureDepth = (node: TreeNode, level: number) => {
    depths[level] = Math.max(depths[level] ?? 0, look(node).height);
    if (isStack(node)) {
      const stack = node.children.reduce((sum, child) => sum + look(child).height + 3, 0);
      depths[level + 1] = Math.max(depths[level + 1] ?? 0, stack);
    } else node.children.forEach((child) => measureDepth(child, level + 1));
  };
  tops.forEach((top) => measureDepth(top, 0));
  const levelTop = (level: number) => depths.slice(0, level).reduce((sum, depth) => sum + depth + LEVEL, 0);

  const box = (node: TreeNode, x: number, y: number, marks: Mark[]) => {
    people += 1 + node.spouses.length;
    const { name, life, spouses, height } = look(node);
    const color = options.theme === "plain" ? colors.main : node.branch < 0 ? colors.main : LINES[node.branch % LINES.length];
    marks.push(
      { kind: "rect", x, y, width: BOX, height, fill: "#ffffff", stroke: color, line: 0.35, radius: 1.5 },
      { kind: "rect", x: x + 0.2, y: y + 1.5, width: 1.2, height: height - 3, fill: color },
    );
    let at = y + 1.4;
    for (const line of name) {
      at += NAME * 1.25;
      marks.push({ kind: "text", x: x + BOX / 2 + 0.6, y: at, text: clip(line, BOX - 4, NAME, measure, true), size: NAME, color: "#1c1917", bold: true, align: "center" });
    }
    if (life) {
      at += SMALL * 1.35;
      marks.push({ kind: "text", x: x + BOX / 2 + 0.6, y: at, text: life, size: SMALL, color: "#57534e", align: "center" });
    }
    if (spouses.length) at += 0.6;
    for (const line of spouses) {
      at += SMALL * 1.3;
      marks.push({ kind: "text", x: x + BOX / 2 + 0.6, y: at, text: clip(line, BOX - 4, SMALL, measure), size: SMALL, color: "#57534e", align: "center" });
    }
    return height;
  };
  const wire = (points: Array<[number, number]>): Mark => ({ kind: "path", points, stroke: colors.accent, line: 0.5 });

  const block = (node: TreeNode, level: number): Block => {
    const y = levelTop(level);
    const below = levelTop(level + 1);
    if (isStack(node)) {
      // Children without children stand below each other, which keeps the tree narrow.
      return {
        width: BOX + GAP + 5,
        center: BOX / 2,
        draw: (x, _, marks) => {
          const start = y + look(node).height;
          let at = below;
          const wires: Mark[] = [];
          for (const child of node.children) {
            const height = box(child, x + 5, at, marks);
            wires.push(wire([[x + 2.5, at + height / 2], [x + 5, at + height / 2]]));
            wires.unshift(wire([[x + 2.5, start], [x + 2.5, at + height / 2]]));
            at += height + 3;
          }
          marks.unshift(...wires);
          box(node, x, y, marks);
        },
      };
    }
    const children = node.children.map((child) => block(child, level + 1));
    const sum = children.reduce((total, { width }) => total + width, 0);
    const width = Math.max(BOX + GAP, sum);
    const offset = (width - sum) / 2;
    const centers: number[] = [];
    children.reduce((left, child) => (centers.push(left + child.center), left + child.width), offset);
    const center = centers.length ? (centers[0] + centers[centers.length - 1]) / 2 : BOX / 2;
    return {
      width,
      center: Math.max(BOX / 2, center),
      draw: (x, _, marks) => {
        const middle = x + Math.max(BOX / 2, center);
        const height = look(node).height;
        if (children.length) {
          const bus = below - LEVEL / 2;
          marks.push(wire([[middle, y + height], [middle, bus]]));
          if (centers.length > 1 || centers[0] !== middle - x) marks.push(wire([[x + Math.min(centers[0], middle - x), bus], [x + Math.max(centers[centers.length - 1], middle - x), bus]]));
          for (const at of centers) marks.push(wire([[x + at, bus], [x + at, below]]));
        }
        box(node, middle - BOX / 2, y, marks);
        children.reduce((left, child) => (child.draw(left, 0, marks), left + child.width), x + offset);
      },
    };
  };

  const blocks = tops.map((top) => block(top, top.generation - first));
  const marks: Mark[] = [];
  const width = blocks.reduce((total, one) => (one.draw(total, 0, marks), total + one.width), 0) - GAP;
  const height = Math.max(levelTop(depths.length) - LEVEL, 1);

  // Under the title stands what the family wrote, or else the name of the genealogy.
  const subtitle = options.subtitle || (options.withFamilyName && familyName && familyName.trim() !== options.title.trim() ? familyName : "");
  const title = { size: Math.max(9, Math.min(22, width / 28)), gap: 0 };
  title.gap = title.size * 2.6 + (subtitle ? title.size * 0.8 : 0);
  /** The tree with its heading in a frame, `margin` away from the edge, at a scale. */
  const draw = (sheetWidth: number, sheetHeight: number, margin: number, heading = Math.min(title.gap * 2, (sheetHeight - margin * 3.8) * 0.16)): { sheet: Sheet; scale: number } => {
    const border = margin * 1.9;
    const scale = Math.min((sheetWidth - border * 2) / width, (sheetHeight - border * 2 - heading) / height, 3);
    const size = Math.min((heading / title.gap) * title.size, (sheetWidth - border * 3) / Math.max(1, measure(options.title, 1, true)));
    const top = border + heading;
    const sheet: Sheet = {
      width: sheetWidth,
      height: sheetHeight,
      marks: [
        { kind: "rect", x: 0, y: 0, width: sheetWidth, height: sheetHeight, fill: colors.paper },
        ...frame(sheetWidth, sheetHeight, margin * 0.6, colors),
        { kind: "text", x: sheetWidth / 2, y: border + size * 0.9, text: options.title, size, color: colors.main, bold: true, align: "center" },
        ...(subtitle
          ? [{ kind: "text", x: sheetWidth / 2, y: border + size * 1.75, text: clip(subtitle, sheetWidth - border * 2, size * 0.45, measure), size: size * 0.45, color: colors.soft, align: "center" } as Mark]
          : []),
        ...marks.map((mark) => place(mark, (sheetWidth - width * scale) / 2, top + Math.max(0, sheetHeight - border - top - height * scale) * 0.2, scale)),
        { kind: "text", x: sheetWidth / 2, y: sheetHeight - margin * 1.3, text: date, size: Math.max(2.4, margin * 0.2), color: colors.soft, align: "center" },
      ],
    };
    return { sheet, scale };
  };

  if (options.format === "fit" || options.format === "tiles") {
    const margin = 14;
    const full = draw(Math.max(width + margin * 3.8, 120), height + title.gap + margin * 3.8, margin, title.gap);
    if (options.format === "fit") return { sheets: [full.sheet], people, textSize: NAME * full.scale, leftOut };
    const scale = tileScale(full.sheet, options.landscape);
    const shrunk = { width: full.sheet.width * scale, height: full.sheet.height * scale, marks: full.sheet.marks.map((mark) => place(mark, 0, 0, scale)) };
    return { sheets: tiles(shrunk, options.landscape, words), people, textSize: NAME * full.scale * scale, leftOut };
  }
  const paper = PAPERS[options.format];
  const { sheet, scale } = options.landscape ? draw(paper.height, paper.width, paper.margin) : draw(paper.width, paper.height, paper.margin);
  return { sheets: [sheet], people, textSize: NAME * scale, leftOut };
}

/** Strip that two neighbouring sheets share, and the rim no home printer reaches. */
const OVERLAP = 10;
const RIM = 8;

const tileSteps = (landscape: boolean) => (landscape ? [297, 210] : [210, 297]).map((side) => side - RIM * 2 - OVERLAP);

/** Makes a sheet a little smaller when that saves a row or a column of nearly empty paper. */
function tileScale({ width, height }: Sheet, landscape: boolean): number {
  const [stepX, stepY] = tileSteps(landscape);
  const sizes = [[width, stepX], [height, stepY]].map(([side, step]) => (Math.max(1, Math.floor((side - OVERLAP) / step)) * step + OVERLAP) / side);
  return Math.min(1, ...sizes.filter((size) => size >= 0.8));
}

/** Cuts a large sheet into A4 sheets with marks that show where they meet. */
function tiles(full: Sheet, landscape: boolean, words: Words): Sheet[] {
  const [width, height] = landscape ? [297, 210] : [210, 297];
  const [stepX, stepY] = tileSteps(landscape);
  const columns = Math.max(1, Math.ceil((full.width - OVERLAP) / stepX - 1e-6));
  const rows = Math.max(1, Math.ceil((full.height - OVERLAP) / stepY - 1e-6));
  const sheets: Sheet[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [left, top] = [RIM - column * stepX, RIM - row * stepY];
      const white = (x: number, y: number, w: number, h: number): Mark => ({ kind: "rect", x, y, width: w, height: h, fill: "#ffffff" });
      sheets.push({
        width,
        height,
        marks: [
          ...full.marks.map((mark) => place(mark, left, top)).filter((mark) => touches(mark, width, height)),
          // The rim stays white: it is cut off or glued under the next sheet.
          white(-1, -1, width + 2, RIM + 1),
          white(-1, height - RIM, width + 2, RIM + 1),
          white(-1, -1, RIM + 1, height + 2),
          white(width - RIM, -1, RIM + 1, height + 2),
          { kind: "rect", x: RIM, y: RIM, width: width - RIM * 2, height: height - RIM * 2, stroke: "#999999", line: 0.15 },
          { kind: "text", x: width / 2, y: height - 3, text: words("tile", { row: row + 1, column: column + 1, rows, columns }), size: 3, color: "#555555", align: "center" },
        ],
      });
    }
  }
  return sheets;
}

function touches(mark: Mark, width: number, height: number): boolean {
  if (mark.kind === "text") return mark.y > 0 && mark.y - mark.size < height && Math.abs(mark.x - width / 2) < width / 2 + mark.text.length * mark.size;
  const xs = mark.kind === "rect" ? [mark.x, mark.x + mark.width] : mark.points.map(([x]) => x);
  const ys = mark.kind === "rect" ? [mark.y, mark.y + mark.height] : mark.points.map(([, y]) => y);
  return Math.max(...xs) >= 0 && Math.min(...xs) <= width && Math.max(...ys) >= 0 && Math.min(...ys) <= height;
}
