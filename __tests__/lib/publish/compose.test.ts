import { compose, FORMATS, headCouple, KINDS, LAYOUT, type PublishedLink, type PublishedPerson, type PublishOptions, type Source } from "@/lib/publish/compose";
import { clip, type Mark, type Measure, type Sheet, wrap } from "@/lib/publish/sheet";

const measure: Measure = (text, size) => text.length * size * 0.55;
const words = (key: string, values?: Record<string, string | number>) => (values ? `${key}(${Object.values(values).join("|")})` : key);

const person = (id: string, values: Partial<PublishedPerson> = {}): PublishedPerson => ({
  id,
  full_name: `Nguyễn Văn ${id.toUpperCase()}`,
  gender: "male",
  birth_year: null,
  death_year: null,
  is_deceased: false,
  is_in_law: false,
  generation: null,
  birth_order: null,
  branch_id: null,
  lunar_death_day: null,
  lunar_death_month: null,
  place_of_birth: null,
  ...values,
});

/** One couple, three children, and three children of the first. */
const persons = [
  person("ong", { generation: 1, birth_year: 1900, death_year: 1970, is_deceased: true, lunar_death_day: 10, lunar_death_month: 3 }),
  person("ba", { generation: 1, gender: "female", is_in_law: true }),
  person("a", { generation: 2, birth_order: 1, birth_year: 1930 }),
  person("b", { generation: 2, birth_order: 2 }),
  person("c", { generation: 2, birth_order: 3, branch_id: "chi" }),
  ...["d", "e", "f"].map((id) => person(id, { generation: 3, birth_year: 1960 })),
];
const link = (type: string, person_a: string, person_b: string) => ({ type, person_a, person_b, marriage_order: null }) as PublishedLink;
const links = [
  link("marriage", "ong", "ba"),
  ...["a", "b", "c"].flatMap((id) => [link("biological_child", "ong", id), link("biological_child", "ba", id)]),
  ...["d", "e", "f"].map((id) => link("biological_child", "a", id)),
];
const source: Source = { persons, links, date: "28/12/2026", code: null };
const options: PublishOptions = {
  ...LAYOUT,
  kind: "book",
  format: "a4",
  landscape: false,
  theme: "classic",
  scope: { type: "all" },
  title: "Gia phả họ Nguyễn",
  subtitle: "",
  genFrom: null,
  genTo: null,
  withSpouses: true,
  hideLiving: false,
  withAnniversaries: true,
};
const publish = (values: Partial<PublishOptions>, from: Source = source) => compose(from, { ...options, ...values }, measure, words);
const texts = (sheets: Sheet[]) => sheets.flatMap(({ marks }) => marks.flatMap((mark) => (mark.kind === "text" ? [mark.text] : [])));

function outside({ width, height, marks }: Sheet): Mark[] {
  return marks.filter((mark) => {
    if (mark.kind === "text") {
      const wide = measure(mark.text, mark.size);
      const left = mark.align === "center" ? mark.x - wide / 2 : mark.align === "right" ? mark.x - wide : mark.x;
      return left < 0 || left + wide > width + 0.01 || mark.y > height || mark.y - mark.size < 0;
    }
    if (mark.kind === "rect") return mark.x < -0.01 || mark.y < -0.01 || mark.x + mark.width > width + 0.01 || mark.y + mark.height > height + 0.01;
    return mark.points.some(([x, y]) => x < 0 || y < 0 || x > width || y > height);
  });
}

describe("publications", () => {
  it.each(KINDS.flatMap((kind) => FORMATS[kind].filter((format) => format !== "tiles").flatMap((format) => [true, false].map((landscape) => ({ kind, format, landscape })))))(
    "keeps everything on the paper: $kind $format landscape=$landscape",
    (values) => {
      const { sheets, people } = publish(values);
      expect(people).toBe(8);
      expect(sheets.flatMap(outside)).toEqual([]);
    },
  );

  it.each([
    { textScale: 1.45, columns: 2 as const, freshPages: true },
    { textScale: 0.85, columns: 2 as const },
    { textScale: 1.45, boxWidth: 30, spacing: 0.6 },
    { boxWidth: 52, spacing: 1.8, stacked: false },
  ])("keeps everything on the paper however it is laid out: %o", (values) => {
    for (const kind of KINDS)
      for (const format of FORMATS[kind].filter((one) => one !== "tiles"))
        for (const landscape of [true, false]) {
          const { sheets, people } = publish({ kind, format, landscape, preface: "Lời mở đầu của dòng họ. ".repeat(200), ...values }, { ...source, familyName: "Dòng họ Nguyễn ở làng" });
          expect(people).toBe(8);
          expect(sheets.flatMap(outside)).toEqual([]);
        }
  });

  it("fills two columns before it starts a new page", () => {
    const many = { ...source, persons: Array.from({ length: 120 }, (_, index) => person(`p${index}`, { generation: 1 })), links: [] };
    const one = publish({}, many).sheets;
    const two = publish({ columns: 2 }, many).sheets;
    expect(two.length - 1).toBe(Math.ceil((one.length - 1) / 2));
    expect(texts(two).filter((text) => text.startsWith("Nguyễn Văn P"))).toHaveLength(120);
  });

  it("prints a preface, and only the facts asked for", () => {
    const written = (values: Partial<PublishOptions>) => texts(publish(values).sheets).join(" ");
    expect(written({ preface: "Uống nước nhớ nguồn" })).toContain("preface Uống nước nhớ nguồn");
    expect(written({ withParents: false })).not.toContain("childOf");
    expect(written({ withChildren: false })).not.toContain("children(");
    expect(written({ withYears: false })).not.toContain("1900");
    expect(written({ kind: "list", withParents: false, withYears: false })).not.toMatch(/column\.(parents|years)/);
    // Each of the three generations on its own page, after the cover.
    expect(publish({ freshPages: true }).sheets).toHaveLength(4);
  });

  it("knows the couple at the head of what is published", () => {
    const head = (scope: PublishOptions["scope"]) => headCouple({ persons, links }, scope).map(({ id }) => id);
    expect(head({ type: "all" })).toEqual(["ong", "ba"]);
    // The husband comes first, also when the line is that of his wife.
    expect(head({ type: "person", id: "ba" })).toEqual(["ong", "ba"]);
    expect(head({ type: "branch", id: "chi" })).toEqual(["c"]);
    expect(head({ type: "person", id: "" })).toEqual([]);
  });

  it("names everybody once in the book, with family and anniversary", () => {
    const written = texts(publish({}).sheets);
    for (const { full_name } of persons) expect(written.filter((text) => text === full_name)).toHaveLength(1);
    expect(written).toContain("1900\u00a0–\u00a01970");
    expect(written).toContain("anniversary(10/3)");
    expect(written.join(" ")).toContain("Nguyễn Văn ONG, Nguyễn Văn BA");
  });

  it("can leave out years of the living, spouses and anniversaries", () => {
    const written = texts(publish({ hideLiving: true, withSpouses: false, withAnniversaries: false }).sheets);
    expect(written).toContain("1900\u00a0–\u00a01970");
    expect(written).not.toContain("1930");
    expect(written).not.toContain("Nguyễn Văn BA");
    expect(written.join(" ")).not.toContain("anniversary");
  });

  it("limits the people to a branch, a person's line or generations", () => {
    expect(publish({ scope: { type: "branch", id: "chi" } }).people).toBe(1);
    expect(publish({ scope: { type: "person", id: "a" } }).people).toBe(4);
    expect(publish({ kind: "tree", format: "fit", scope: { type: "person", id: "a" } }).people).toBe(4);
    expect(publish({ genFrom: 2, genTo: 2 }).people).toBe(3);
    expect(publish({ kind: "tree", format: "fit", genFrom: 2 }).people).toBe(6);
    expect(publish({ scope: { type: "person", id: "" } }).people).toBe(0);
    expect(publish({ kind: "tree", format: "fit", scope: { type: "person", id: "" } }).people).toBe(0);
  });

  it("starts new pages for a large family and repeats the heading", () => {
    const many = Array.from({ length: 400 }, (_, index) => person(`p${index}`, { generation: 1 }));
    const { sheets } = publish({ kind: "list", format: "a5" }, { ...source, persons: many, links: [] });
    expect(sheets.length).toBeGreaterThan(5);
    expect(sheets.flatMap(outside)).toEqual([]);
    expect(texts(sheets.slice(2, 3))).toContain("continued(generation(1))");
  });

  it("never leaves a heading alone at the bottom of a page", () => {
    const generations = Array.from({ length: 60 }, (_, index) => person(`g${index}`, { generation: Math.floor(index / 2) + 1 }));
    for (const format of FORMATS.book) {
      const { sheets } = publish({ format }, { ...source, persons: generations, links: [] });
      for (const { marks } of sheets.slice(1)) {
        const body = marks.flatMap((mark) => (mark.kind === "text" ? [mark.text] : [])).slice(0, -2);
        expect(body.at(-1)).toMatch(/^Nguyễn/);
      }
    }
  });

  it("cuts the tree into sheets that together show every name", () => {
    // Ten children with a child each, so that they stand side by side.
    const wide = ["ong", ...Array.from({ length: 10 }, (_, index) => [`x${index}`, `y${index}`]).flat()].map((id) => person(id));
    const { sheets, people } = publish(
      { kind: "tree", format: "tiles" },
      { ...source, persons: wide, links: Array.from({ length: 10 }, (_, index) => [link("biological_child", "ong", `x${index}`), link("biological_child", `x${index}`, `y${index}`)]).flat() },
    );
    expect(people).toBe(21);
    expect(sheets.length).toBeGreaterThan(2);
    expect(sheets.every(({ width, height }) => width === 210 && height === 297)).toBe(true);
    const written = new Set(texts(sheets));
    for (const { full_name } of wide) expect(written).toContain(full_name);
    const [rows, columns] = texts(sheets).find((text) => text.startsWith("tile("))!.slice(5, -1).split("|").slice(2).map(Number);
    expect(rows * columns).toBe(sheets.length);
  });

  it("says how small the names of a tree become on small paper", () => {
    const large = publish({ kind: "tree", format: "a0", landscape: true }).textSize!;
    expect(publish({ kind: "tree", format: "a4", landscape: true }).textSize!).toBeLessThan(large);
  });
});

describe("text", () => {
  it("breaks at spaces and shortens with an ellipsis", () => {
    expect(wrap("Nguyễn Văn A", 6, 1, measure)).toEqual(["Nguyễn Văn", "A"]);
    expect(clip("Nguyễn Văn A", 5, 1, measure)).toBe("Nguyễn V…");
    expect(clip("An", 5, 1, measure)).toBe("An");
  });

  it("counts generations from the links and keeps the order of the family", () => {
    const bare = persons.map((one) => ({ ...one, generation: null })).reverse();
    const found = texts(publish({ kind: "book" }, { ...source, persons: bare }).sheets);
    expect(found.some((text) => text.includes("noGeneration"))).toBe(false);
    const at = ["ong", "ba", "a", "b", "c", "f"].map((id) => found.findIndex((text) => text === `Nguyễn Văn ${id.toUpperCase()}`));
    expect(at.every((place, index) => place >= 0 && (index === 0 || place > at[index - 1]))).toBe(true);
  });

  it("prints exact dates and the resting place of the dead only", () => {
    const more = { birth_day: 5, birth_month: 6, death_day: 7, death_month: 8, resting_place: "Nghĩa trang làng", other_names: "Cụ Tổ" };
    const found = texts(publish({ kind: "book" }, { ...source, persons: persons.map((one) => ({ ...one, ...more })) }).sheets).join(" ");
    expect(found).toContain("born(5/6/1900) · died(7/8/1970)");
    expect(found.match(/restsAt/g)).toHaveLength(1);
    expect(found.match(/born\(/g)).toHaveLength(1);
  });

  it("says how many have no place in the tree", () => {
    expect(publish({ kind: "tree", format: "fit" }).leftOut).toBe(0);
    expect(publish({ kind: "tree", format: "fit", genTo: 1 }).leftOut).toBe(0);
    expect(publish({ kind: "tree", format: "fit" }, { ...source, persons: [...persons, person("x")] }).leftOut).toBe(1);
  });

  it("starts the tree of a branch from its head, not from a wife without parents", () => {
    const branch = [person("a", { branch_id: "one" }), person("vo", { gender: "female", is_in_law: true, branch_id: "one" }), person("d", { branch_id: "one" }), person("ong")];
    const tree = publish({ kind: "tree", format: "fit", withSpouses: false, scope: { type: "branch", id: "one" } }, { ...source, persons: branch, links: [link("biological_child", "ong", "a"), link("marriage", "a", "vo"), link("biological_child", "a", "d"), link("biological_child", "vo", "d")] });
    expect(texts(tree.sheets).join(" ")).toContain("Nguyễn Văn A");
  });
});
