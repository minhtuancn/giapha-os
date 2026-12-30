import { gravesNamed, yearOf } from "@/lib/sites/match";
import type { PublicGrave } from "@/lib/sites/values";

const grave = (id: string, name: string | null, birthYear: number | null = null, deathYear: number | null = null): PublicGrave => ({ id, name, birthYear, deathYear, lat: null, lng: null, note: "", tomb: null, stone: { style: "slab" as const, options: null, partnerOnLeft: true }, liesWith: null, family: null, memorial: null });

test("a stone is matched by name without accents, and by years that do not disagree", () => {
  const graves = [grave("a", "Nguyễn Văn Đức"), grave("b", "Nguyễn Văn Đức", 1920, 1988), grave("c", "Nguyễn Văn Đức", 1950, 2010), grave("d", "Nguyễn Văn Đức Anh"), grave("e", null)];
  expect(gravesNamed(graves, { name: "NGUYỄN  VĂN ĐỨC", birthYear: 1920, deathYear: 1988 }).map(({ id }) => id)).toEqual(["b", "a"]);
  expect(gravesNamed(graves, { name: "", birthYear: 1920, deathYear: null })).toEqual([]);
});

test("the year of a date on a stone", () => {
  expect([yearOf("12/3/1988"), yearOf("1920"), yearOf(undefined)]).toEqual([1988, 1920, null]);
});
