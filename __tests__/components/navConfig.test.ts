import fs from "fs";
import { findActive, NAV_SECTIONS, visibleSections, visibleTabs } from "@/components/navConfig";

const items = NAV_SECTIONS.flatMap((section) => section.items);
const tabs = items.flatMap((item) => item.tabs);

describe("navigation", () => {
  it("links to pages that exist, each once", () => {
    const missing = tabs.filter(({ href }) => !fs.existsSync(`app${href}/page.tsx`));
    expect(missing).toEqual([]);
    expect(new Set(tabs.map(({ href }) => href)).size).toBe(tabs.length);
  });

  it("reaches every page of the dashboard", () => {
    const pages = fs
      .readdirSync("app/dashboard", { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && fs.existsSync(`app/dashboard/${entry.name}/page.tsx`))
      .map(({ name }) => `/dashboard/${name}`);
    expect(pages.filter((page) => !tabs.some(({ href }) => href === page))).toEqual([]);
  });

  it("reaches the AI settings, family administrators only", () => {
    const ai = tabs.find(({ href }) => href === "/dashboard/settings/ai-chat");
    expect(ai?.only).toBe("family");
  });

  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard/members/123", "/dashboard/members"],
    ["/dashboard/couples/a_b", "/dashboard/couples"],
    ["/dashboard/graves/3d", "/dashboard/graves/3d"],
    ["/dashboard/graves/123", "/dashboard/graves"],
    ["/dashboard/events", "/dashboard/events"],
    ["/f/nguyen/tree", "/dashboard/tree"],
    ["/f/nguyen/dashboard", "/dashboard"],
  ])("marks %s as part of %s", (path, href) => {
    expect(findActive(path)?.tab.href).toBe(href);
  });

  it("shows members only what they can open", () => {
    const member = { isAdmin: false, family: { canEdit: false, isAdmin: false } };
    const shown = visibleSections(member).flatMap((section) => section.items);
    expect(shown.map(({ labelKey }) => labelKey)).not.toContain("nav.data");
    const settings = shown.find(({ labelKey }) => labelKey === "nav.settings")!;
    expect(visibleTabs(settings, member).map(({ href }) => href)).toEqual(["/dashboard/preferences", "/dashboard/plan"]);
  });

  it("offers editors the page that links relatives", () => {
    const members = items.find(({ labelKey }) => labelKey === "nav.members")!;
    const hrefs = (canEdit: boolean) =>
      visibleTabs(members, { isAdmin: false, family: { canEdit, isAdmin: false } }).map(({ href }) => href);
    expect(hrefs(true)).toContain("/dashboard/link-relatives");
    expect(hrefs(false)).not.toContain("/dashboard/link-relatives");
  });
});
