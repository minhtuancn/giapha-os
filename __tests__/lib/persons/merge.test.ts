/** @jest-environment node */
jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({ getDb: jest.fn() }));
import { factsFrom, movedLinks, refusalOf } from "@/lib/persons/merge";

const link = (id: string, type: string, person_a: string, person_b: string) => ({ id, type, person_a, person_b, marriage_order: null });

describe("two records of one person", () => {
  it("takes what the kept one lacks, a date only whole, and keeps the other name", () => {
    const keep = { full_name: "Nguyễn Thị Hằng", other_names: null, address: null, birth_year: 1960, birth_month: null, note: "Đã có", religion: null, is_deceased: false, generation: 2 };
    const drop = { full_name: "Nguyễn Thi Hằng", other_names: "Bà Hai", address: "Thôn 7", birth_year: 1961, birth_month: 3, note: "Khác", religion: "catholic", death_year: 2020, lunar_death_month: 5, is_deceased: true, generation: null };
    const facts = factsFrom(keep, drop);
    expect(facts).toMatchObject({ address: "Thôn 7", religion: "catholic", is_deceased: true, death_year: 2020, lunar_death_month: 5, other_names: "Bà Hai, Nguyễn Thi Hằng" });
    expect(facts).not.toHaveProperty("birth_year");
    expect(facts).not.toHaveProperty("birth_month");
    expect(facts).not.toHaveProperty("note");
    expect(facts).not.toHaveProperty("generation");
    expect(facts).not.toHaveProperty("full_name");
  });

  it("takes a date the kept one lacks, though the database says its leap month is false", () => {
    const keep = { full_name: "A", birth_year: null, lunar_birth_is_leap_month: false, death_year: null, death_month: null, lunar_death_is_leap_month: false };
    const drop = { full_name: "A", death_year: 1990, death_month: 4, lunar_death_is_leap_month: false, lunar_birth_is_leap_month: false };
    const facts = factsFrom(keep, drop);
    expect(facts).toMatchObject({ death_year: 1990, death_month: 4, lunar_death_is_leap_month: false });
    expect(facts).not.toHaveProperty("birth_year");
    expect(facts).not.toHaveProperty("lunar_birth_is_leap_month");
  });

  it("refuses an ancestor, and more than two parents", () => {
    const links = [link("1", "biological_child", "cha", "keep"), link("2", "biological_child", "me", "drop"), link("3", "biological_child", "keep", "con")];
    expect(refusalOf("keep", "drop", links)).toBeNull();
    expect(refusalOf("keep", "con", links)).toBe("LINE");
    expect(refusalOf("keep", "drop", [...links, link("4", "biological_child", "ong", "drop")])).toBe("PARENTS");
  });

  it("moves the links of the other, without twins or a link to itself", () => {
    const links = [
      link("1", "biological_child", "cha", "keep"),
      link("2", "biological_child", "cha", "drop"),
      link("3", "marriage", "drop", "vo"),
      link("4", "marriage", "keep", "drop"),
      link("5", "biological_child", "drop", "con"),
      link("6", "marriage", "vo", "keep"),
    ];
    expect(movedLinks("keep", "drop", links)).toEqual({ move: [{ id: "5", person_a: "keep", person_b: "con" }], remove: ["2", "3", "4"] });
  });

  it("keeps each marriage of the same two people when their order tells them apart", () => {
    const links = [{ ...link("1", "marriage", "drop", "vo"), marriage_order: 1 }, { ...link("2", "divorced", "drop", "vo"), marriage_order: 2 }, { ...link("3", "marriage", "vo", "keep"), marriage_order: 1 }];
    expect(movedLinks("keep", "drop", links)).toEqual({ move: [{ id: "2", person_a: "keep", person_b: "vo" }], remove: ["1"] });
  });
});
