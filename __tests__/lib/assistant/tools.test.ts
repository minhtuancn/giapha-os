/** What the assistant may read and suggest, without a model. */
jest.mock("server-only", () => ({}));
jest.mock("@/app/actions/proposals", () => ({ sendProposal: jest.fn() }));
jest.mock("@/app/dashboard/members/[id]/grave/actions", () => ({ upsertGraveRecord: jest.fn() }));
import { chosenRows, leftOutKey, newPerson, resolve, sameAs, sameKey, toldAbout, waitingFor } from "@/components/assistant/saveProposal";
import type { Proposal } from "@/lib/assistant/proposals";
import { runCommand } from "@/lib/assistant/commands";
import { readCommand } from "@/lib/assistant/slash";
import { suggestionsFor } from "@/lib/assistant/suggestions";
import { runTool, toolList, type ToolContext } from "@/lib/assistant/tools";

const person = (id: string, full_name: string, extra: object = {}) => ({
  id, full_name, gender: "male", birth_year: null, birth_month: null, birth_day: null, birth_order: null, generation: null, is_in_law: false,
  is_deceased: true, death_year: null, death_month: null, death_day: null, lunar_death_year: null, lunar_death_month: null, lunar_death_day: null,
  lunar_death_is_leap_month: false, other_names: null, place_of_birth: null, branch_id: null, ...extra,
});
const ROWS: Record<string, unknown[]> = {
  branches: [{ id: "chi", name: "Chi Cả" }, { id: "hai", name: "Chi Hai" }],
  persons: [
    person("to", "Nguyễn Văn Tổ", { generation: 1, birth_year: 1900, branch_id: "chi" }),
    person("an", "Nguyễn Văn An", { generation: 2, birth_year: 1930 }),
    person("binh", "Nguyễn Văn Bình", { generation: 2, birth_year: 1935 }),
    person("lan1", "Trần Thị Lan", { gender: "female", birth_year: 1940 }),
    person("lan2", "Trần Thị Lan", { gender: "female", birth_year: 1960, is_deceased: false }),
    person("cuong", "Nguyễn Văn Cường", { generation: 3, birth_year: 1960, is_deceased: false }),
  ],
  relationships: [["to", "an"], ["to", "binh"], ["an", "cuong"]].map(([person_a, person_b], id) => ({ id: `r${id}`, type: "biological_child", person_a, person_b, marriage_order: null })),
};
const db = {
  from: (table: string) => {
    const result = { data: ROWS[table] ?? [], error: null, count: 0 };
    const chain: Record<string, unknown> = { execute: async () => result, maybeSingle: async () => ({ data: null, error: null }) };
    for (const step of ["select", "eq", "is", "in"]) chain[step] = () => chain;
    return chain;
  },
};
const context = (extra: Partial<ToolContext> = {}): ToolContext => ({ db: db as never, familyId: "f", canEdit: true, hideLiving: false, terms: {}, proposals: [], ...extra });
const run = async (ctx: ToolContext, name: string, args: object) => JSON.parse(await runTool(ctx, name, JSON.stringify(args)));

describe("reading", () => {
  it("finds people without accents and by how they are called", async () => {
    expect((await run(context(), "find_person", { name: "nguyen van an" })).people).toMatchObject([{ name: "Nguyễn Văn An", parents: ["Nguyễn Văn Tổ"], children: ["Nguyễn Văn Cường"] }]);
    expect((await run(context(), "find_person", { name: "cụ An" })).count).toBe(1);
  });

  it("takes the words for relatives from the app", async () => {
    const answer = await run(context(), "how_related", { from: "Nguyễn Văn Cường", to: "Nguyễn Văn Bình" });
    expect(JSON.stringify(answer)).toContain("Chú");
  });

  it("asks who is meant when several carry the name", async () => {
    expect(await run(context(), "how_related", { from: "Trần Thị Lan", to: "Nguyễn Văn An" })).toMatchObject({ error: expect.stringContaining("2"), people: [{}, {}] });
  });

  it("names no living person to an outside service", async () => {
    const outside = context({ hideLiving: true });
    const told = JSON.stringify([
      await run(outside, "find_person", { name: "Nguyễn" }),
      await run(outside, "missing_information", {}),
      await run(outside, "how_related", { from: "Nguyễn Văn Cường", to: "Nguyễn Văn Bình" }),
      await run(outside, "propose_person", { full_name: "Nguyễn Văn Dũng", gender: "male", parents: ["Nguyễn"] }),
    ]);
    expect(told).not.toContain("Cường");
    expect(told).toContain("Nguyễn Văn An");
  });
});

describe("who asks, and where", () => {
  it("knows the reader and the person whose page is open", async () => {
    const mine = context({ me: "cuong", viewing: "binh" });
    expect((await run(mine, "find_person", { name: "tôi" })).people).toMatchObject([{ name: "Nguyễn Văn Cường" }]);
    expect(JSON.stringify(await run(mine, "how_related", { from: "tôi", to: "người này" }))).toContain("Chú");
    expect((await run(context(), "how_related", { from: "tôi", to: "Nguyễn Văn Bình" })).error).toContain("chưa nối");
  });

  it("lists and counts without naming the living to an outside service", async () => {
    expect(await run(context(), "list_people", { generation: 2, gender: "male" })).toMatchObject({ count: 2, names: ["Nguyễn Văn An (1930)", "Nguyễn Văn Bình (1935)"] });
    const outside = await run(context({ hideLiving: true }), "list_people", { living: true });
    expect(outside).toMatchObject({ count: 2, names: [] });
    expect(await run(context(), "family_numbers", {})).toMatchObject({ members: 6, living: 2 });
  });

  it("offers questions about what is there", async () => {
    const found = await suggestionsFor(context({ me: "cuong", viewing: "binh" }));
    expect(found.slice(0, 2)).toEqual([{ kind: "about", name: "Nguyễn Văn Bình" }, { kind: "related", name: "Nguyễn Văn Bình" }]);
    expect(await suggestionsFor(context({ me: "cuong" }))).toContainEqual({ kind: "related", name: "Nguyễn Văn Bình" });
  });
});

describe("a member who may only propose", () => {
  it("proposes a whole day of death, which counts its lunar day when approved", async () => {
    const member = context({ canEdit: false, mayPropose: true });
    expect(await run(member, "propose_change", { name: "Nguyễn Văn An", death_year: 1990, death_month: 3, death_day: 4 })).toMatchObject({ ok: true });
    expect(member.proposals).toMatchObject([{ kind: "change", review: true, fields: { death_year: 1990, death_month: 3, death_day: 4, is_deceased: true } }]);
    expect(Object.keys((member.proposals[0] as { fields: object }).fields).filter((column) => column.startsWith("lunar_"))).toEqual([]);
  });
});

describe("commands", () => {
  const words = (key: string, params?: object) => `${key}${params ? JSON.stringify(params) : ""}`;
  it("are read with and without accents, in both languages", () => {
    expect(readCommand("/tìm  Nguyễn Văn An")).toEqual({ command: "find", rest: "Nguyễn Văn An" });
    expect(readCommand("/days 30")).toEqual({ command: "days", rest: "30" });
    expect(readCommand("/lạ")).toBeNull();
    expect(readCommand("Tìm /tim")).toBeNull();
  });

  it("are answered from the genealogy, and left to a model when it has to be understood", async () => {
    const mine = context({ me: "cuong" });
    expect(await runCommand(words, mine, { command: "find", rest: "van an" })).toContain("Nguyễn Văn An");
    expect(await runCommand(words, mine, { command: "related", rest: "Nguyễn Văn Bình" })).toContain("Chú");
    expect(await runCommand(words, context(), { command: "related", rest: "Nguyễn Văn Bình" })).toBe('relation.notLinked{"name":"tôi","count":0}');
    expect(await runCommand(words, mine, { command: "numbers", rest: "" })).toContain('"members":6');
    expect(await runCommand(words, mine, { command: "missing", rest: "" })).toContain("gap.not_linked_to_anyone");
    expect(await runCommand(words, mine, { command: "children", rest: "Nguyễn Văn Tổ" })).toMatch(/childrenOf.*"count":2[\s\S]*Nguyễn Văn An[\s\S]*Nguyễn Văn Bình/u);
    expect(await runCommand(words, mine, { command: "children", rest: "" })).toBe("needName");
    expect(await runCommand(words, mine, { command: "generation", rest: "đời 3" })).toContain("Nguyễn Văn Cường");
    expect(await runCommand(words, mine, { command: "generation", rest: "" })).toBe("needGeneration");
    expect(await runCommand(words, mine, { command: "branches", rest: "" })).toContain("Chi Cả");
    expect(readCommand("/con Nguyễn Văn Tổ")).toEqual({ command: "children", rest: "Nguyễn Văn Tổ" });
    expect(await runCommand(words, mine, { command: "add", rest: "ông Cả" })).toBeNull();
    expect(await runCommand(words, mine, { command: "add", rest: "" })).toBe("needWords");
  });
});

describe("suggesting", () => {
  it("sends on what a member proposes, in the fields that can be proposed", async () => {
    const member = context({ canEdit: false, mayPropose: true });
    expect(toolList(member).map((tool) => tool.function.name).filter((name) => name.startsWith("propose"))).toEqual(["propose_change"]);
    await run(member, "propose_change", { name: "Nguyễn Văn An", birth_year: 1931 });
    expect(member.proposals).toMatchObject([{ kind: "change", review: true, fields: { birth_year: 1931 } }]);
    expect((await run(member, "propose_change", { name: "Nguyễn Văn An", occupation_detail: "Thợ mộc" })).error).toBeTruthy();
    expect((await run(member, "propose_event", { name: "Họp họ", date: "2027-01-02" })).error).toBeTruthy();
  });

  it("proposes an event only with a day", async () => {
    const ctx = context();
    expect((await run(ctx, "propose_event", { name: "Họp họ" })).error).toBeTruthy();
    await run(ctx, "propose_event", { name: "Họp họ", date: "2027-01-02", location: "Nhà thờ họ" });
    expect(ctx.proposals).toMatchObject([{ kind: "event", event: { name: "Họp họ", event_date: "2027-01-02", location: "Nhà thờ họ" } }]);
  });

  it("offers changes only to those who may make them", async () => {
    const reader = context({ canEdit: false });
    expect(toolList(reader).map((tool) => tool.function.name).filter((name) => name.startsWith("propose"))).toEqual([]);
    expect((await run(reader, "propose_person", { full_name: "A", gender: "male" })).error).toBeTruthy();
    expect(reader.proposals).toEqual([]);
  });

  it("stores both calendars for a lunar death date", async () => {
    const ctx = context();
    await run(ctx, "propose_person", { full_name: "Nguyễn Văn Dũng", gender: "male", death_year: "2020", death_month: "1", death_day: "1", death_date_is_lunar: "true" });
    expect(ctx.proposals[0]).toMatchObject({ kind: "add", person: { is_deceased: true, death_year: 2020, death_month: 1, death_day: 25, lunar_death_year: 2020, lunar_death_month: 1, lunar_death_day: 1 } });
  });

  it("refuses dates that cannot be", async () => {
    const ctx = context();
    expect((await run(ctx, "propose_person", { full_name: "A", gender: "male", birth_year: 1990, death_year: 1950 })).error).toBeTruthy();
    expect((await run(ctx, "propose_person", { full_name: "A", gender: "male", birth_month: 13 })).error).toBeTruthy();
    expect(ctx.proposals).toEqual([]);
  });

  it("does not offer the same person twice, and says who has the name already", async () => {
    const ctx = context();
    expect((await run(ctx, "propose_person", { full_name: "Nguyễn Văn An", gender: "male" })).warning).toBeTruthy();
    await run(ctx, "propose_person", { full_name: "Nguyễn Văn An", gender: "male" });
    expect(ctx.proposals).toHaveLength(1);
    expect(ctx.proposals[0]).toMatchObject({ same: [{ id: "an" }] });
  });

  it("refuses links that exist or turn the tree upside down", async () => {
    const ctx = context();
    expect((await run(ctx, "propose_link", { name: "Nguyễn Văn An", other: "Nguyễn Văn Tổ", role: "parent" })).error).toBeTruthy();
    expect((await run(ctx, "propose_link", { name: "Nguyễn Văn Tổ", other: "Nguyễn Văn Cường", role: "parent" })).error).toBeTruthy();
    expect(ctx.proposals).toEqual([]);
  });

  it("survives arguments that are not JSON", async () => {
    expect(JSON.parse(await runTool(context(), "find_person", "{oops")).error).toBeTruthy();
  });
});

describe("saving", () => {
  it("waits for the parent proposed in the same talk, then places the child below", async () => {
    const ctx = context();
    await run(ctx, "propose_person", { full_name: "Nguyễn Văn Dũng", gender: "male", parents: ["Nguyễn Văn Cường"] });
    await run(ctx, "propose_person", { full_name: "Nguyễn Thị Hoa", gender: "female", parents: ["Dũng"] });
    const [father, child] = ctx.proposals as Array<Extract<Proposal, { kind: "add" }>>;
    expect(waitingFor(father, {}, ctx.proposals)).toBeNull();
    expect(waitingFor(child, {}, ctx.proposals)).toBe("Dũng");
    const saved = ctx.proposals.map((proposal) => (proposal === father ? { ...father, done: { person: { id: "dung", generation: 4, branch_id: "chi" } } } : proposal));
    expect(waitingFor(child, {}, saved)).toBeNull();
    const parent = resolve(child.links[0], undefined, saved)!;
    expect(newPerson(child.person, [{ role: "parent", person: parent }])).toMatchObject({ generation: 5, branch_id: "chi", parent_ids: ["dung"], is_in_law: false });
  });

  it("asks which of two people of the same name is meant", async () => {
    const ctx = context();
    await run(ctx, "propose_person", { full_name: "Nguyễn Văn Dũng", gender: "male", spouse: "Trần Thị Lan" });
    const [proposal] = ctx.proposals;
    expect(waitingFor(proposal, {}, ctx.proposals)).toBe("Trần Thị Lan");
    expect(waitingFor(proposal, { [`${proposal.id}:0`]: "lan2" }, ctx.proposals)).toBeNull();
  });
});

describe("people entered twice", () => {
  it("finds a likely twin and proposes to make them one, never an ancestor", async () => {
    ROWS.persons.push(person("lan3", "Trần Thị Lan", { gender: "female", birth_year: 1940 }));
    try {
      const ctx = context();
      const found = await run(ctx, "find_duplicates", {});
      expect(found.count).toBe(1);
      expect(found.pairs[0]).toMatchObject({ first: expect.stringContaining("#lan1"), second: expect.stringContaining("#lan3"), alike: "100%" });
      await run(ctx, "propose_merge", { name: "#lan1", other: "#lan3" });
      expect(ctx.proposals).toMatchObject([{ kind: "merge", keep: { id: "lan1" }, drop: { id: "lan3" } }]);
      expect((await run(ctx, "propose_merge", { name: "Nguyễn Văn Tổ", other: "Nguyễn Văn Cường" })).error).toContain("tổ tiên");
      expect(await run(context({ canEdit: false, mayPropose: true }), "find_duplicates", {})).toEqual({ error: "Không có công cụ này." });
    } finally {
      ROWS.persons.pop();
    }
  });
});

describe("a new person who is somebody already there", () => {
  it("writes what was told into the record the user picked, and waits for no relative", async () => {
    const ctx = context();
    await run(ctx, "propose_person", { full_name: "Nguyễn Văn Bình", gender: "male", parents: ["Ai Đó"], address: "Thôn 7", birth_year: 1935 });
    const [proposal] = ctx.proposals as Array<Extract<Proposal, { kind: "add" }>>;
    expect(proposal.same).toMatchObject([{ id: "binh" }]);
    expect(sameAs(proposal, {})).toBeNull();
    const picks = { [sameKey(proposal)]: "binh" };
    expect(sameAs(proposal, picks)).toMatchObject({ id: "binh" });
    expect(waitingFor(proposal, picks, ctx.proposals)).toBeNull();
    expect(toldAbout(proposal)).toEqual({ address: "Thôn 7", birth_year: 1935 });
  });
});

describe("changes of many", () => {
  type Many = Extract<Proposal, { kind: "many" }>;
  const names = (ctx: ToolContext) => (ctx.proposals[0] as Many).rows.map(({ name }) => name).sort();

  it("writes one fact for everybody who descends from somebody", async () => {
    const ctx = context();
    expect(await run(ctx, "propose_group_change", { group: { descendants_of: "cụ Tổ" }, set: { religion: "Công giáo" } })).toMatchObject({ ok: true, in_group: 4, to_change: 4 });
    expect(names(ctx)).toEqual(["Nguyễn Văn An", "Nguyễn Văn Bình", "Nguyễn Văn Cường", "Nguyễn Văn Tổ"]);
    expect((ctx.proposals[0] as Many).rows[0]).toMatchObject({ before: { religion: null }, fields: { religion: "catholic" } });
    const [proposal] = ctx.proposals as Many[];
    expect(chosenRows(proposal, { [leftOutKey(proposal, proposal.rows[0])]: "1" })).toHaveLength(3);
  });

  it("narrows by every condition given, and reaches nobody without one", async () => {
    const ctx = context();
    await run(ctx, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ", include_self: false, living: false }, set: { branch: "chi hai" } });
    expect(names(ctx)).toEqual(["Nguyễn Văn An", "Nguyễn Văn Bình"]);
    expect(ctx.proposals[0]).toMatchObject({ branches: { hai: "Chi Hai" } });
    const none = context();
    expect((await run(none, "propose_group_change", { group: {}, set: { religion: "Phật giáo" } })).error).toBeTruthy();
    expect((await run(none, "propose_group_change", { group: { include_spouses: true, birthplace: "  ", branch: " " }, set: { religion: "Phật giáo" } })).error).toBeTruthy();
    expect((await run(none, "propose_group_change", { group: { generation: 2 }, set: {} })).error).toBeTruthy();
    expect((await run(none, "propose_group_change", { group: { generation: 2 }, set: { branch: "Chi Ba" } })).error).toContain("Chi Cả");
    expect((await run(none, "propose_group_change", { group: { generation: 2 }, set: { religion: "đạo lạ" } })).error).toBeTruthy();
    expect(none.proposals).toEqual([]);
  });

  it("writes for the children of somebody, and takes the blanks a model fills in as no condition", async () => {
    const ctx = context();
    const result = await run(ctx, "propose_group_change", {
      group: { children_of: "Nguyễn Văn Tổ", generation: 0, to_generation: "", religion: "", birthplace: " ", lacks: null },
      set: { place_of_birth: "Thôn 8, Xã Hồng Phong, Tỉnh Ninh Bình", generation: 0, religion: "chưa rõ", birth_order: "  " },
    });
    expect(result).toMatchObject({ ok: true, in_group: 2, to_change: 2 });
    expect(names(ctx)).toEqual(["Nguyễn Văn An", "Nguyễn Văn Bình"]);
    expect((ctx.proposals[0] as Many).rows[0].fields).toEqual({ place_of_birth: "Thôn 8, Xã Hồng Phong, Tỉnh Ninh Bình" });
    const siblings = context();
    await run(siblings, "propose_group_change", { group: { siblings_of: "Nguyễn Văn An" }, set: { religion: "Phật giáo" } });
    expect(names(siblings)).toEqual(["Nguyễn Văn Bình"]);
    const generation = context();
    await run(generation, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ", generation: "đời 3" }, set: { religion: "Phật giáo" } });
    expect(names(generation)).toEqual(["Nguyễn Văn Cường"]);
    const unread = context();
    expect((await run(unread, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ", generation: "ba" }, set: { religion: "Phật giáo" } })).error).toBeTruthy();
    expect(unread.proposals).toEqual([]);
  });

  it("leaves out who has it already, and on request who has anything", async () => {
    const all = context();
    expect(await run(all, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ" }, set: { branch: "Chi Cả" } })).toMatchObject({ to_change: 3, already_so: 1 });
    const empty = context();
    expect(await run(empty, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ" }, set: { branch: "Chi Hai" }, only_empty: true })).toMatchObject({ to_change: 3, kept_because_filled: 1 });
    const over = context();
    expect(await run(over, "propose_group_change", { group: { descendants_of: "Nguyễn Văn Tổ" }, set: { branch: "Chi Hai" } })).toMatchObject({ to_change: 4, replaces_something_else: 1 });
  });

  it("asks who is meant instead of guessing, and takes the mark it gave", async () => {
    const ctx = context();
    const { error } = await run(ctx, "propose_group_change", { group: { names: ["Trần Thị Lan"] }, set: { religion: "none" } });
    expect(error).toContain("#lan1");
    expect(ctx.proposals).toEqual([]);
    await run(ctx, "propose_group_change", { group: { names: ["Trần Thị Lan (1940)"] }, set: { religion: "none" } });
    expect((ctx.proposals[0] as Many).rows.map(({ id }) => id)).toEqual(["lan1"]);
  });

  it("corrects several people differently in one card, and tells what it could not", async () => {
    const ctx = context();
    const answer = await run(ctx, "propose_changes", { changes: [{ name: "Nguyễn Văn An", birth_year: 1931 }, { name: "Nguyễn Văn Bình", clear: ["birth_date"], religion: "Phật giáo" }, { name: "Người Lạ", birth_year: 1900 }, { name: "Nguyễn Văn Tổ", birth_year: 3000 }] });
    expect(answer).toMatchObject({ to_change: 2 });
    expect(answer.problems).toHaveLength(2);
    expect((ctx.proposals[0] as Many).rows).toMatchObject([{ id: "an", before: { birth_year: 1930 }, fields: { birth_year: 1931 } }, { id: "binh", fields: { birth_year: null, religion: "buddhist" } }]);
  });

  it("adds a whole family at once, without one mistake holding back the others", async () => {
    const ctx = context();
    const answer = await run(ctx, "propose_people", { people: [{ full_name: "Nguyễn Văn Đức", gender: "male", parents: ["Nguyễn Văn Cường"] }, { full_name: "Nguyễn Thị Mai", gender: "female", parents: ["Nguyễn Văn Đức"] }, { gender: "male" }] });
    expect(answer).toMatchObject({ proposed: 2 });
    expect(answer.problems).toHaveLength(1);
    expect(ctx.proposals[1]).toMatchObject({ kind: "add", links: [{ role: "parent", draft: ctx.proposals[0].id }] });
  });

  it("names no living person to an outside service", async () => {
    const outside = context({ hideLiving: true });
    const text = await runTool(outside, "propose_group_change", JSON.stringify({ group: { descendants_of: "Nguyễn Văn Tổ" }, set: { religion: "Công giáo" } }));
    expect(text).not.toContain("Cường");
    expect(outside.proposals[0]).toMatchObject({ rows: expect.arrayContaining([expect.objectContaining({ id: "cuong" })]) });
    expect(await runTool(outside, "list_people", JSON.stringify({ descendants_of: "Nguyễn Văn An" }))).not.toContain("Cường");
  });

  it("takes a wrong link away, and is for editors only", async () => {
    const ctx = context();
    await run(ctx, "propose_unlink", { name: "Nguyễn Văn An", other: "Nguyễn Văn Tổ" });
    expect(ctx.proposals).toMatchObject([{ kind: "unlink", role: "parent", linkId: "r0" }]);
    expect((await run(ctx, "propose_unlink", { name: "Nguyễn Văn An", other: "Nguyễn Văn Bình" })).error).toBeTruthy();
    const member = context({ canEdit: false, mayPropose: true });
    for (const tool of ["propose_group_change", "propose_changes", "propose_people", "propose_unlink", "propose_grave"]) expect((await run(member, tool, { group: { generation: 1 } })).error).toBe("Không có công cụ này.");
  });

  it("reads a faith to write that was also given as a condition, or a condition that means anybody", async () => {
    for (const group of [{ descendants_of: "cụ Tổ", religion: "Công giáo" }, { descendants_of: "cụ Tổ", religion: "mọi tôn giáo" }, { descendants_of: "cụ Tổ", gender: "tất cả" }]) {
      const ctx = context();
      expect(await run(ctx, "propose_group_change", { group, set: { religion: "Công giáo" } })).toMatchObject({ ok: true, to_change: 4 });
    }
    // With something else to write, the faith stays a condition: nobody is Catholic yet, so nobody is reached.
    const kept = context();
    expect((await run(kept, "propose_group_change", { group: { descendants_of: "cụ Tổ", religion: "Công giáo" }, set: { religion: "Công giáo", address: "Thôn 7" } })).error).toBeTruthy();
    expect(kept.proposals).toEqual([]);
    const wrong = await run(context(), "propose_group_change", { group: { descendants_of: "cụ Tổ", religion: "đạo lạ" }, set: { religion: "Công giáo" } });
    expect(wrong.error).toContain("set");
  });

  it("writes where somebody lives in its own field, for one or a whole household", async () => {
    const one = context();
    expect(await run(one, "propose_change", { name: "Nguyễn Văn Cường", address: "Thôn 7, xã Hồng Phong, tỉnh Ninh Bình" })).toMatchObject({ ok: true });
    expect(one.proposals).toMatchObject([{ kind: "change", fields: { address: "Thôn 7, xã Hồng Phong, tỉnh Ninh Bình" } }]);
    const many = context();
    expect(await run(many, "propose_changes", { changes: [{ name: "Nguyễn Văn An", address: "Thôn 7" }, { name: "Nguyễn Văn Bình", address: "Thôn 7" }] })).toMatchObject({ to_change: 2 });
    expect((many.proposals[0] as Many).rows[0]).toMatchObject({ fields: { address: "Thôn 7" } });
    const member = context({ canEdit: false, mayPropose: true });
    expect((await run(member, "propose_change", { name: "Nguyễn Văn An", address: "Thôn 7" })).error).toBeTruthy();
  });

  it("tells the model to correct somebody who is there rather than add them again", async () => {
    const answer = await run(context(), "propose_person", { full_name: "Nguyễn Văn Bình", gender: "male" });
    expect(answer.warning).toContain("propose_change");
  });

  it("empties a field that is wrong", async () => {
    const ctx = context();
    await run(ctx, "propose_change", { name: "Nguyễn Văn An", clear: ["religion", "branch"] });
    expect(ctx.proposals).toMatchObject([{ kind: "change", fields: { religion: null, branch_id: null } }]);
  });
});
