import { layoutCemetery, type PlacedTomb } from "@/lib/graves/cemetery";
import { familyOrder } from "@/lib/tree/generations";
import { buildGravesOverview, type OverviewGrave, type OverviewPerson } from "@/lib/graves/overview";
import { sharedTombs, tombOf, tombStyle, tombWidth, type TombStyle } from "@/lib/graves/tomb";

const t = (key: string, values: Record<string, string | number>) => `${key} ${Object.values(values)[0]}`;
const tomb = (id: string, row: number, order: number, line = -1, style: TombStyle = "slab"): PlacedTomb => ({ id, name: id, lines: [], style, row, order, line });

describe("tomb styles", () => {
  it("keeps the look that fits the status until somebody chooses", () => {
    expect(tombStyle(null, "has_grave")).toBe("slab");
    expect(tombStyle(null, "cremated_urn")).toBe("urn");
    expect(tombStyle(undefined, "unknown")).toBe("mound");
    expect(tombStyle("stupa", "has_grave")).toBe("stupa");
    expect(tombStyle("something else", "has_grave")).toBe("slab");
  });

  const person = (id: string, over: Partial<OverviewPerson> = {}) =>
    ({ id, full_name: id, gender: "male", generation: 1, avatar_url: null, is_deceased: true, birth_year: 1900, birth_month: null, birth_day: null, death_year: 1970, death_month: null, death_day: null, lunar_death_year: null, lunar_death_month: null, lunar_death_day: null, lunar_death_is_leap_month: false, ...over }) as OverviewPerson;
  const grave = (id: string, person_id: string, over: Partial<OverviewGrave> = {}) =>
    ({ id, person_id, grave_status: "has_grave", burial_type: null, cemetery_name: null, cemetery_address: null, gps_lat: null, gps_lng: null, epitaph: null, headstone_text: null, caretaker_person_id: null, is_prepared: false, public_memorial: false, ...over }) as OverviewGrave;

  it("shows a couple with red letters only for the one who lives", async () => {
    const { graves: [couple] } = await buildGravesOverview({
      persons: [person("husband"), person("wife", { gender: "female", is_deceased: false, birth_year: 1905, death_year: null })],
      graves: [grave("g", "husband", { tomb_style: "double", partner_person_id: "wife" })],
      events: [],
      tributes: [],
    });
    const drawn = tombOf(couple, t);
    expect(drawn).toMatchObject({ style: "double", name: "husband", prepared: false, partnerOnLeft: true });
    expect(drawn.partner).toMatchObject({ name: "wife", prepared: true, lines: ["", "1905 – ", ""] });
  });

  it("forgets the partner in a tomb for one", async () => {
    const { graves: [alone] } = await buildGravesOverview({
      persons: [person("a"), person("b")],
      graves: [grave("g", "a", { tomb_style: "round", partner_person_id: "b" })],
      events: [],
      tributes: [],
    });
    expect(alone.partner).toBeNull();
  });

  it("draws a couple with a record each once", () => {
    const row = (id: string, personId: string, style: TombStyle, partner?: string) => ({ id, personId, style, partner: partner ? { personId: partner } : null });
    expect(Object.fromEntries(sharedTombs([row("g1", "a", "slab"), row("g2", "b", "double", "a"), row("g3", "c", "slab")]))).toEqual({ g1: "g2", g2: "g2", g3: "g3" });
    // Both chose a tomb for two with each other.
    expect(Object.fromEntries(sharedTombs([row("g1", "a", "double", "b"), row("g2", "b", "double", "a")]))).toEqual({ g1: "g1", g2: "g1" });
    // A second wife who also names him keeps a tomb of her own.
    expect(Object.fromEntries(sharedTombs([row("g1", "a", "double", "b"), row("g2", "b", "slab"), row("g3", "c", "double", "a")]))).toEqual({ g1: "g1", g2: "g1", g3: "g3" });
  });
});

describe("the family's burial ground", () => {
  it("puts lines after each other, the eldest child first, spouses together", () => {
    const people = [["old", 1880], ["wife", 1885], ["second", 1912], ["first", 1910], ["b", 1940], ["a", 1935], ["c", 1936]].map(([id, birth_year]) => ({ id: String(id), birth_year: Number(birth_year) }));
    const child = (person_a: string, person_b: string) => ({ type: "biological_child", person_a, person_b });
    const places = familyOrder(people, [
      { type: "marriage", person_a: "old", person_b: "wife" },
      child("old", "first"), child("old", "second"), child("wife", "first"), child("wife", "second"),
      child("first", "b"), child("first", "a"), child("second", "c"),
    ]);
    const order = [...places].sort(([, a], [, b]) => a.order - b.order);
    expect(order.map(([id]) => id)).toEqual(["old", "wife", "first", "a", "b", "second", "c"]);
    expect(order.map(([, { line }]) => line)).toEqual([-1, -1, 0, 0, 0, 1, 1]);
  });

  it("survives someone who is their own ancestor", () => {
    const loop = [{ type: "biological_child", person_a: "a", person_b: "b" }, { type: "biological_child", person_a: "b", person_b: "a" }];
    expect(familyOrder([{ id: "a", birth_year: 1 }, { id: "b", birth_year: 2 }], loop).size).toBe(2);
  });

  it("never lets two tombs touch, whatever their width", () => {
    const tombs = Array.from({ length: 24 }, (_, i) => tomb(`t${i}`, 1 + (i % 3), i, Math.floor(i / 6), i % 4 === 0 ? "double" : "slab"));
    const { spots, width, depth, altarZ } = layoutCemetery(tombs);
    expect(spots).toHaveLength(24);
    for (const a of spots) {
      const half = tombWidth(a.tomb.style) / 2;
      expect(Math.abs(a.x) + half).toBeLessThan(width / 2);
      expect(Math.abs(a.z) + 1.7).toBeLessThan(depth / 2);
      expect(altarZ! - a.z).toBeGreaterThan(2.5);
      for (const b of spots) if (a !== b && a.z === b.z) expect(Math.abs(a.x - b.x)).toBeGreaterThan(half + tombWidth(b.tomb.style) / 2 + 0.9);
    }
  });

  it("stands the elders at the back and lines apart, with an altar only for several", () => {
    const { spots } = layoutCemetery([tomb("child", 2, 5, 0), tomb("cousin", 2, 6, 1), tomb("sibling", 2, 4, 0), tomb("elder", 1, 0)]);
    const at = (id: string) => spots.find((spot) => spot.tomb.id === id)!;
    expect(at("elder").z).toBeLessThan(at("child").z);
    expect(at("cousin").x - at("child").x).toBeGreaterThan(at("child").x - at("sibling").x);
    expect(layoutCemetery([tomb("alone", 1, 0)]).altarZ).toBeNull();
    expect(layoutCemetery([]).spots).toEqual([]);
  });
});
