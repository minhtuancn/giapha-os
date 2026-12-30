/**
 * Navigation of the signed-in application, shared by the desktop sidebar, the
 * tablet rail, the phone menu and the tabs above each page.
 *
 * The menu lists areas; the pages of one area are its tabs. Keys are full
 * next-intl paths.
 */
import {
  CalendarDots,
  ChartBar,
  FlowerLotus,
  Gear,
  House,
  Images,
  StarFour,
  TreeStructure,
  Users,
  UsersFour,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

/** Show only to editors or admins of the family, or to platform admins. */
type Only = "editor" | "family" | "platform";

export interface NavTab {
  labelKey: string;
  href: string;
  only?: Only;
}

export interface NavItem {
  labelKey: string;
  /** Where the name must fit a fifth of a phone. */
  shortKey?: string;
  icon: Icon;
  /** Pages of the area; the first one the viewer may see opens from the menu. */
  tabs: NavTab[];
}

export interface NavSection {
  labelKey: string;
  items: NavItem[];
}

/** The four places used most: the phone keeps them in reach, the sidebar shows them first. */
const PLACES: NavItem[] = [
  {
    labelKey: "nav.home",
    icon: House,
    tabs: [
      { labelKey: "nav.dashboard", href: "/dashboard" },
      { labelKey: "nav.feed", href: "/dashboard/feed" },
      { labelKey: "nav.announcements", href: "/dashboard/announcements" },
      { labelKey: "nav.groups", href: "/dashboard/groups" },
    ],
  },
  {
    labelKey: "nav.tree",
    shortKey: "nav.treeShort",
    icon: TreeStructure,
    tabs: [
      { labelKey: "nav.tree", href: "/dashboard/tree" },
      { labelKey: "nav.kinship", href: "/dashboard/kinship" },
      { labelKey: "nav.aiRelationship", href: "/dashboard/ai-relationship" },
      { labelKey: "nav.publish", href: "/dashboard/publish", only: "editor" },
    ],
  },
  {
    labelKey: "nav.members",
    icon: Users,
    tabs: [
      { labelKey: "nav.members", href: "/dashboard/members" },
      { labelKey: "nav.proposals", href: "/dashboard/proposals" },
      { labelKey: "nav.linkRelatives", href: "/dashboard/link-relatives", only: "editor" },
      { labelKey: "nav.couples", href: "/dashboard/couples" },
      { labelKey: "nav.branches", href: "/dashboard/branches" },
      { labelKey: "nav.lineage", href: "/dashboard/lineage" },
    ],
  },
  {
    labelKey: "nav.memorialDays",
    shortKey: "nav.memorialShort",
    icon: CalendarDots,
    tabs: [
      { labelKey: "nav.events", href: "/dashboard/events" },
      { labelKey: "nav.familyEvents", href: "/dashboard/family-events" },
      { labelKey: "nav.calendar", href: "/dashboard/calendar" },
    ],
  },
];

/** The fifth place: everything else. */
const MORE: NavItem[] = [
  {
    labelKey: "nav.graves",
    icon: FlowerLotus,
    tabs: [
      { labelKey: "nav.gravesOverview", href: "/dashboard/graves" },
      { labelKey: "nav.graveWork", href: "/dashboard/graves/care" },
      { labelKey: "nav.graves3d", href: "/dashboard/graves/3d" },
      { labelKey: "nav.cemeteries", href: "/dashboard/cemeteries" },
      { labelKey: "nav.cemeteryMap", href: "/dashboard/cemetery-map" },
      { labelKey: "nav.cemeteryReview", href: "/dashboard/cemetery-review" },
    ],
  },
  { labelKey: "nav.gallery", icon: Images, tabs: [{ labelKey: "nav.gallery", href: "/dashboard/gallery" }] },
  {
    labelKey: "nav.stats",
    icon: ChartBar,
    tabs: [
      { labelKey: "nav.stats", href: "/dashboard/stats" },
      { labelKey: "nav.timeline", href: "/dashboard/timeline" },
      { labelKey: "nav.birthplaces", href: "/dashboard/map" },
    ],
  },
  {
    labelKey: "nav.astrologyAndFengShui",
    icon: StarFour,
    tabs: [
      { labelKey: "nav.astrology", href: "/dashboard/tuvi" },
      { labelKey: "nav.matchAges", href: "/dashboard/tuvi/compare" },
      { labelKey: "nav.fengShui", href: "/dashboard/fengshui" },
    ],
  },
  {
    labelKey: "nav.manageFamily",
    icon: UsersFour,
    tabs: [
      { labelKey: "nav.myFamilies", href: "/dashboard/families" },
      { labelKey: "nav.editFamily", href: "/dashboard/families/edit", only: "family" },
      { labelKey: "nav.addFamily", href: "/families/new" },
      { labelKey: "nav.invitations", href: "/dashboard/invitations", only: "family" },
      { labelKey: "nav.moderation", href: "/dashboard/moderation", only: "family" },
      { labelKey: "nav.history", href: "/dashboard/history", only: "family" },
      { labelKey: "nav.data", href: "/dashboard/data", only: "family" },
      { labelKey: "nav.users", href: "/dashboard/users", only: "platform" },
    ],
  },
  {
    labelKey: "nav.settings",
    icon: Gear,
    tabs: [
      { labelKey: "nav.account", href: "/dashboard/account" },
      { labelKey: "nav.preferences", href: "/dashboard/preferences" },
      { labelKey: "nav.notifications", href: "/dashboard/notifications" },
      { labelKey: "nav.plan", href: "/dashboard/plan" },
      { labelKey: "nav.familySettings", href: "/dashboard/settings", only: "family" },
      { labelKey: "nav.aiAssistant", href: "/dashboard/settings/ai-chat", only: "family" },
    ],
  },
];

export const NAV_SECTIONS: NavSection[] = [
  { labelKey: "nav.places", items: PLACES },
  { labelKey: "nav.more", items: MORE },
];

export interface NavViewer {
  isAdmin: boolean;
  family: { canEdit: boolean; isAdmin: boolean };
}

export function visibleTabs(item: NavItem, { isAdmin, family }: NavViewer): NavTab[] {
  return item.tabs.filter(({ only }) =>
    only === "platform" ? isAdmin : only === "family" ? family.isAdmin : only === "editor" ? family.canEdit : true,
  );
}

/** The sections and areas the viewer can open: the main places, then the rest. */
export function visibleSections(viewer: NavViewer): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => visibleTabs(item, viewer).length > 0),
  })).filter((section) => section.items.length > 0);
}

/** The area and page a path belongs to: the longest matching address wins. */
export function findActive(pathname: string | null): { item: NavItem; tab: NavTab } | null {
  // A family's own pages: its tree, and its overview.
  const family = pathname?.match(/^\/f\/[^/]+\/(\w+)/);
  const path = family ? (family[1] === "tree" ? "/dashboard/tree" : "/dashboard") : pathname;
  if (!path) return null;

  let best: { item: NavItem; tab: NavTab } | null = null;
  for (const item of NAV_SECTIONS.flatMap(({ items }) => items)) {
    for (const tab of item.tabs) {
      const matches = path === tab.href || (tab.href !== "/dashboard" && path.startsWith(`${tab.href}/`));
      if (matches && (!best || tab.href.length > best.tab.href.length)) best = { item, tab };
    }
  }
  return best;
}
