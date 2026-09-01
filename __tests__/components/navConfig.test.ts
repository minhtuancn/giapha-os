import { NAV_SECTIONS } from "@/components/navConfig";

describe("NAV_SECTIONS", () => {
  it("keeps daily navigation before specialist tools", () => {
    expect(NAV_SECTIONS.slice(0, 4).map(({ labelKey }) => labelKey)).toEqual([
      "nav.overview",
      "nav.genealogy",
      "nav.events",
      "nav.graves",
    ]);
  });
});
