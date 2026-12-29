import { completeDates } from "@/utils/completeDates";
import { computeEvents, computeEventsWithLunar } from "@/utils/eventHelpers";

const person = {
  id: "p", full_name: "Cụ Tổ", birth_year: null, birth_month: null, birth_day: null,
  death_year: null as number | null, death_month: null as number | null, death_day: null as number | null,
  lunar_death_year: null, lunar_death_month: null as number | null, lunar_death_day: null as number | null,
  lunar_death_is_leap_month: false, is_deceased: true,
};
const anniversaries = (change: Partial<typeof person>) =>
  [computeEvents, computeEventsWithLunar].map((compute) => compute([{ ...person, ...change }]).filter(({ type }) => type === "death_anniversary"));

describe("the day someone is remembered", () => {
  it.each([
    ["only the lunar day is known", { lunar_death_month: 3, lunar_death_day: 10 }, "10/03 ÂL"],
    ["only the solar date is known", { death_year: 1991, death_month: 8, death_day: 18 }, "09/07 ÂL"],
    ["they died in a leap month", { lunar_death_month: 4, lunar_death_day: 5, lunar_death_is_leap_month: true }, "05/04 ÂL"],
    ["they died on a 30th", { lunar_death_month: 2, lunar_death_day: 30 }, "30/02 ÂL"],
  ])("comes within thirteen months when %s", (_, change, label) => {
    for (const found of anniversaries(change)) {
      expect(found).toHaveLength(1);
      expect(found[0].eventDateLabel).toBe(label);
      expect(found[0].daysUntil).toBeGreaterThanOrEqual(0);
      expect(found[0].daysUntil).toBeLessThan(400);
    }
  });

  it("is not made up for the living or without a day", () => {
    expect(anniversaries({ is_deceased: false, lunar_death_month: 3, lunar_death_day: 10 })).toEqual([[], []]);
    expect(anniversaries({ death_year: 1990 })).toEqual([[], []]);
  });
});

describe("dates from outside", () => {
  it("marks who has a date of death as deceased, in both calendars", () => {
    expect(completeDates({ death_year: 1991, death_month: 8, death_day: 18 })).toMatchObject({
      is_deceased: true, lunar_death_year: 1991, lunar_death_month: 7, lunar_death_day: 9, lunar_death_is_leap_month: false,
    });
    expect(completeDates({ lunar_death_year: 1991, lunar_death_month: 7, lunar_death_day: 9 })).toMatchObject({ death_year: 1991, death_month: 8, death_day: 18 });
  });

  it("keeps what was said, and adds nothing to other changes", () => {
    expect(completeDates({ is_deceased: false, death_year: 1991 })).toEqual({ is_deceased: false, death_year: 1991 });
    expect(completeDates({ full_name: "A" })).toEqual({ full_name: "A" });
    const cleared = { is_deceased: false, death_year: null, death_month: null, death_day: null, lunar_death_day: null };
    expect(completeDates(cleared)).toEqual(cleared);
  });
});
