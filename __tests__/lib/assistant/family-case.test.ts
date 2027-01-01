import type { Proposal } from "@/lib/assistant/proposals";
import { runTool, type ToolContext } from "@/lib/assistant/tools";

// The shape of a real family where asking for the children's birthplace went wrong:
// the father has no generation written, one child has, one child has a second name in brackets.
const person = (id: string, full_name: string, extra: object = {}) => ({
  id, full_name, gender: "male", birth_year: null, birth_month: null, birth_day: null, birth_order: null, generation: null, is_in_law: false,
  is_deceased: false, death_year: null, death_month: null, death_day: null, lunar_death_year: null, lunar_death_month: null, lunar_death_day: null,
  lunar_death_is_leap_month: false, other_names: null, place_of_birth: null, branch_id: null, religion: null, ...extra,
});
const CHILDREN = ["Đoàn Thị Ngát (Lưu)", "Đoàn Văn Hoàng", "Đoàn Văn Lung", "Đoàn Văn Dung", "Đoàn Văn Du", "Đoàn Thị Ngọt", "Đoàn Thanh Lâm", "Đoàn Thị Rịu", "Đoàn Văn Quyết", "Đoàn Thị Thay", "Đoàn Thị Màu"];
const ROWS: Record<string, unknown[]> = {
  branches: [],
  persons: [
    person("cu", "Đoàn Văn Cụ", { is_deceased: true }),
    person("ninh", "Đoàn Ngọc Ninh", { birth_year: 1917, is_deceased: true }),
    person("vo", "Nguyễn Thị Vợ", { gender: "female", is_in_law: true, is_deceased: true }),
    ...CHILDREN.map((name, index) => person(`c${index}`, name, { ...(index === 1 && { generation: 3, is_deceased: true }), ...(index === 6 && { other_names: "Giuse", is_deceased: true }), ...(name.includes("Thị") && { gender: "female" }) })),
  ],
  relationships: [
    { id: "r0", type: "biological_child", person_a: "cu", person_b: "ninh" },
    { id: "r1", type: "marriage", person_a: "ninh", person_b: "vo" },
    ...CHILDREN.map((_, index) => ({ id: `k${index}`, type: "biological_child", person_a: "ninh", person_b: `c${index}` })),
  ].map((link) => ({ marriage_order: null, ...link })),
};
const db = {
  from: (table: string) => {
    const result = { data: ROWS[table] ?? [], error: null, count: 0 };
    const chain: Record<string, unknown> = { execute: async () => result, maybeSingle: async () => ({ data: null, error: null }) };
    for (const step of ["select", "eq", "is", "in"]) chain[step] = () => chain;
    return chain;
  },
};
const context = (): ToolContext => ({ db: db as never, familyId: "f", canEdit: true, hideLiving: false, terms: {}, proposals: [] });
const run = async (ctx: ToolContext, name: string, args: object) => JSON.parse(await runTool(ctx, name, JSON.stringify(args)));
type Many = Extract<Proposal, { kind: "many" }>;
const PLACE = "Thôn 8 xã Hồng Phong";

describe("the birthplace of the children of one man", () => {
  it("reaches all eleven, however the model words the group", async () => {
    for (const group of [
      { names: CHILDREN },
      { children_of: "ông Đoàn Ngọc Ninh" },
      { children_of: "Đoàn Ngọc Ninh", names: CHILDREN },
      // The place to write, repeated as a condition.
      { names: CHILDREN, birthplace: PLACE },
      { children_of: "Đoàn Ngọc Ninh", generation: 3 },
      { descendants_of: "Đoàn Ngọc Ninh", include_self: false, generation: 3 },
    ]) {
      const ctx = context();
      expect({ group, answer: await run(ctx, "propose_group_change", { group, set: { place_of_birth: PLACE } }) }).toMatchObject({ answer: { ok: true, to_change: 11 } });
      expect((ctx.proposals[0] as Many).rows.map(({ name }) => name).sort()).toEqual([...CHILDREN].sort());
    }
  });

  it("keeps the birthplace as a condition when something else is written too", async () => {
    const ctx = context();
    const { error } = await run(ctx, "propose_group_change", { group: { children_of: "Đoàn Ngọc Ninh", birthplace: PLACE }, set: { place_of_birth: PLACE, address: "Số 1" } });
    expect(error).toContain(`nơi sinh có "${PLACE}": 0 người`);
    expect(ctx.proposals).toEqual([]);
  });

  it("says what each condition found when together they leave nobody", async () => {
    const ctx = context();
    const { error } = await run(ctx, "propose_group_change", { group: { children_of: "Đoàn Ngọc Ninh", generation: 4 }, set: { place_of_birth: PLACE } });
    expect(error).toContain("các con của Đoàn Ngọc Ninh: 11 người");
    expect(error).toContain("đời 4: 0 người");
    expect(error).toContain("ở đời 3");
    expect(ctx.proposals).toEqual([]);
    const counted = await run(context(), "list_people", { children_of: "Đoàn Ngọc Ninh", living: true, gender: "male", birthplace: "Hà Nội" });
    expect(counted).toMatchObject({ count: 0, why: expect.stringContaining("còn sống") });
  });
});
