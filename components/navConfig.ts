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
  HardDrives,
  House,
  Images,
  Newspaper,
  ShieldCheck,
  StarFour,
  TreeStructure,
  Users,
  UsersFour,
  UsersThree,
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
  icon: Icon;
  /** Pages of the area; the first one the viewer may see opens from the menu. */
  tabs: NavTab[];
}

export interface NavSection {
  labelKey: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    labelKey: "nav.overview",
    items: [
      { labelKey: "nav.dashboard", icon: House, tabs: [{ labelKey: "nav.dashboard", href: "/dashboard" }] },
      {
        labelKey: "nav.feed",
        icon: Newspaper,
        tabs: [
          { labelKey: "nav.feed", href: "/dashboard/feed" },
          { labelKey: "nav.announcements", href: "/dashboard/announcements" },
          { labelKey: "nav.groups", href: "/dashboard/groups" },
        ],
      },
    ],
  },
  {
    labelKey: "nav.genealogy",
    items: [
      {
        labelKey: "nav.tree",
        icon: TreeStructure,
        tabs: [
          { labelKey: "nav.tree", href: "/dashboard/tree" },
          { labelKey: "nav.publish", href: "/dashboard/publish", only: "editor" },
        ],
      },
      {
        labelKey: "nav.members",
        icon: Users,
        tabs: [
          { labelKey: "nav.members", href: "/dashboard/members" },
          { labelKey: "nav.linkRelatives", href: "/dashboard/link-relatives", only: "editor" },
          { labelKey: "nav.couples", href: "/dashboard/couples" },
          { labelKey: "nav.branches", href: "/dashboard/branches" },
          { labelKey: "nav.lineage", href: "/dashboard/lineage" },
        ],
      },
      {
        labelKey: "nav.kinship",
        icon: UsersThree,
        tabs: [
          { labelKey: "nav.kinship", href: "/dashboard/kinship" },
          { labelKey: "nav.aiRelationship", href: "/dashboard/ai-relationship" },
        ],
      },
      {
        labelKey: "nav.stats",
        icon: ChartBar,
        tabs: [
          { labelKey: "nav.stats", href: "/dashboard/stats" },
          { labelKey: "nav.timeline", href: "/dashboard/timeline" },
          { labelKey: "nav.birthplaces", href: "/dashboard/map" },
        ],
      },
    ],
  },
  {
    labelKey: "nav.remembrance",
    items: [
      {
        labelKey: "nav.graves",
        icon: FlowerLotus,
        tabs: [
          { labelKey: "nav.gravesOverview", href: "/dashboard/graves" },
          { labelKey: "nav.graves3d", href: "/dashboard/graves/3d" },
          { labelKey: "nav.cemeteries", href: "/dashboard/cemeteries" },
          { labelKey: "nav.cemeteryMap", href: "/dashboard/cemetery-map" },
        ],
      },
      {
        labelKey: "nav.eventsAndCalendar",
        icon: CalendarDots,
        tabs: [
          { labelKey: "nav.events", href: "/dashboard/events" },
          { labelKey: "nav.familyEvents", href: "/dashboard/family-events" },
          { labelKey: "nav.calendar", href: "/dashboard/calendar" },
        ],
      },
      { labelKey: "nav.gallery", icon: Images, tabs: [{ labelKey: "nav.gallery", href: "/dashboard/gallery" }] },
      {
        labelKey: "nav.astrologyAndFengShui",
        icon: StarFour,
        tabs: [
          { labelKey: "nav.astrology", href: "/dashboard/tuvi" },
          { labelKey: "nav.fengShui", href: "/dashboard/fengshui" },
        ],
      },
    ],
  },
  {
    labelKey: "nav.administration",
    items: [
      {
        labelKey: "nav.myFamilies",
        icon: UsersFour,
        tabs: [
          { labelKey: "nav.myFamilies", href: "/dashboard/families" },
          { labelKey: "nav.invitations", href: "/dashboard/invitations", only: "family" },
        ],
      },
      {
        labelKey: "nav.moderation",
        icon: ShieldCheck,
        tabs: [
          { labelKey: "nav.moderation", href: "/dashboard/moderation", only: "family" },
          { labelKey: "nav.history", href: "/dashboard/history", only: "family" },
          { labelKey: "nav.users", href: "/dashboard/users", only: "platform" },
        ],
      },
      { labelKey: "nav.data", icon: HardDrives, tabs: [{ labelKey: "nav.data", href: "/dashboard/data", only: "family" }] },
      {
        labelKey: "nav.settings",
        icon: Gear,
        tabs: [
          { labelKey: "nav.preferences", href: "/dashboard/preferences" },
          { labelKey: "nav.plan", href: "/dashboard/plan" },
          { labelKey: "nav.familySettings", href: "/dashboard/settings", only: "family" },
          { labelKey: "nav.aiAssistant", href: "/dashboard/settings/ai-chat", only: "family" },
        ],
      },
    ],
  },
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

/** The sections and areas the viewer can open. */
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
