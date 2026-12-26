import { buildGravesOverview, groupByCemetery, type OverviewGrave, type OverviewPerson } from "@/lib/graves/overview";

const person = (id: string, over: Partial<OverviewPerson> = {}): OverviewPerson => ({
  id,
  full_name: `Person ${id}`,
  gender: "male",
  generation: 1,
  avatar_url: null,
  is_deceased: true,
  birth_year: 1900,
  birth_month: null,
  birth_day: null,
  death_year: 1970,
  death_month: null,
  death_day: null,
  lunar_death_year: null,
  lunar_death_month: null,
  lunar_death_day: null,
  lunar_death_is_leap_month: false,
  ...over,
});
const grave = (id: string, person_id: string, over: Partial<OverviewGrave> = {}): OverviewGrave => ({
  id,
  person_id,
  grave_status: "has_grave",
  burial_type: null,
  cemetery_name: "Đồng Sen",
  cemetery_address: null,
  gps_lat: null,
  gps_lng: null,
  epitaph: null,
  headstone_text: null,
  caretaker_person_id: null,
  is_prepared: false,
  public_memorial: false,
  ...over,
});
const now = new Date(2026, 5, 1, 12);
const build = (input: Partial<Parameters<typeof buildGravesOverview>[0]>) =>
  buildGravesOverview({ persons: [], graves: [], events: [], tributes: [], ...input }, now);

describe("graves overview", () => {
  it("asks for care when nobody visited for a year", async () => {
    const { graves } = await build({
      persons: [person("a"), person("b"), person("c")],
      graves: [grave("ga", "a"), grave("gb", "b"), grave("gc", "c")],
      events: [
        { grave_id: "ga", event_type: "cleaning", event_date: "2026-04-05" },
        { grave_id: "gb", event_type: "cleaning", event_date: "2024-04-04" },
        { grave_id: "gc", event_type: "other", event_date: "2026-05-01" },
      ],
    });
    expect(graves.map(({ id, careDue, lastCare }) => [id, careDue, lastCare])).toEqual([
      ["ga", false, "2026-04-05"],
      ["gb", true, "2024-04-04"],
      ["gc", true, null],
    ]);
  });

  it("links the caretaker and the coming death anniversary", async () => {
    const { graves } = await build({
      persons: [person("a", { death_month: 3, death_day: 1, lunar_death_month: 2, lunar_death_day: 10 }), person("b", { is_deceased: false })],
      graves: [grave("ga", "a", { caretaker_person_id: "b" })],
    });
    expect(graves[0].caretaker).toEqual({ id: "b", name: "Person b" });
    expect(graves[0].anniversary).toMatchObject({ label: "10/02 ÂL" });
    expect(graves[0].anniversary!.daysUntil).toBeGreaterThanOrEqual(0);
  });

  it("lists the dead without a grave, and not the living", async () => {
    const { withoutGrave } = await build({
      persons: [person("a"), person("b"), person("c", { is_deceased: false })],
      graves: [grave("ga", "a")],
    });
    expect(withoutGrave.map(({ id }) => id)).toEqual(["b"]);
  });

  it("burns incense for a day", async () => {
    const { graves } = await build({
      persons: [person("a"), person("b")],
      graves: [grave("ga", "a"), grave("gb", "b")],
      tributes: [
        { grave_id: "ga", created_at: "2026-06-01T01:00:00Z" },
        { grave_id: "gb", created_at: "2026-05-01T01:00:00Z" },
      ],
    });
    expect(graves.map(({ incenseBurning, tributes }) => [incenseBurning, tributes])).toEqual([[true, 1], [false, 1]]);
  });

  it("groups by cemetery, unknown ones last", async () => {
    const { graves } = await build({
      persons: [person("a"), person("b"), person("c")],
      graves: [grave("ga", "a", { cemetery_name: " " }), grave("gb", "b"), grave("gc", "c")],
    });
    expect(groupByCemetery(graves).map((group) => [group.cemetery, group.graves.length])).toEqual([["Đồng Sen", 2], [null, 1]]);
  });
});
