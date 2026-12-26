/**
 * Shared dashboard navigation configuration.
 * Single source of truth for the desktop HeaderMenu and the mobile sidebar,
 * so ordering, grouping, and labels stay consistent across breakpoints.
 *
 * labelKey is a full next-intl path (e.g. "nav.dashboard" or
 * "dashboardWorkflow.headerMenu.calendar") resolved through the root
 * useTranslations() hook.
 */
import {
  CalendarBlank,
  CalendarDots,
  CalendarHeart,
  ChartBar,
  ChatCircleDots,
  ClockCounterClockwise,
  Compass,
  Cross,
  EnvelopeSimple,
  Flag,
  Gear,
  GearSix,
  GitBranch,
  GitCommit,
  GitFork,
  Graph,
  HardDrives,
  Heart,
  House,
  Images,
  MapPin,
  MapTrifold,
  Megaphone,
  Newspaper,
  Stack,
  StarFour,
  TreeStructure,
  UserCircle,
  Users,
  UsersThree,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

export interface NavItem {
  /** Full next-intl key path, e.g. "nav.dashboard". */
  labelKey: string;
  href: string;
  icon: Icon;
  /** Show only to admins of the family, or to platform admins. */
  adminOnly?: "family" | "platform";
}

export interface NavSection {
  /** Full next-intl key path for the section header. */
  labelKey: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    labelKey: "nav.overview",
    items: [
      { labelKey: "nav.dashboard", href: "/dashboard", icon: Graph },
      { labelKey: "nav.feed", href: "/dashboard/feed", icon: Newspaper },
    ],
  },
  {
    labelKey: "nav.genealogy",
    items: [
      { labelKey: "nav.members", href: "/dashboard/members", icon: Users },
      { labelKey: "nav.tree", href: "/dashboard/tree", icon: TreeStructure },
      { labelKey: "nav.branches", href: "/dashboard/branches", icon: GitBranch },
      { labelKey: "dashboardWorkflow.headerMenu.kinship", href: "/dashboard/kinship", icon: UsersThree },
      { labelKey: "nav.lineage", href: "/dashboard/lineage", icon: GitFork },
      { labelKey: "nav.couples", href: "/dashboard/couples", icon: Heart },
      { labelKey: "nav.stats", href: "/dashboard/stats", icon: ChartBar },
    ],
  },
  {
    labelKey: "nav.events",
    items: [
      { labelKey: "nav.events", href: "/dashboard/events", icon: CalendarDots },
      { labelKey: "dashboardWorkflow.headerMenu.calendar", href: "/dashboard/calendar", icon: CalendarBlank },
      { labelKey: "nav.announcements", href: "/dashboard/announcements", icon: Megaphone },
      { labelKey: "dashboardWorkflow.headerMenu.gallery", href: "/dashboard/gallery", icon: Images },
      { labelKey: "nav.familyEvents", href: "/dashboard/family-events", icon: CalendarHeart },
      { labelKey: "nav.timeline", href: "/dashboard/timeline", icon: GitCommit },
    ],
  },
  {
    labelKey: "nav.graves",
    items: [
      { labelKey: "nav.graves", href: "/dashboard/graves", icon: Cross },
      { labelKey: "dashboardWorkflow.headerMenu.cemeteryMap", href: "/dashboard/cemetery-map", icon: MapTrifold },
      { labelKey: "nav.map", href: "/dashboard/map", icon: MapPin },
    ],
  },
  {
    labelKey: "nav.community",
    items: [
      { labelKey: "nav.groups", href: "/dashboard/groups", icon: Stack },
      { labelKey: "nav.families", href: "/dashboard/families", icon: House },
      { labelKey: "nav.invitations", href: "/dashboard/invitations", icon: EnvelopeSimple, adminOnly: "family" },
    ],
  },
  {
    labelKey: "dashboardWorkflow.headerMenu.tools",
    items: [
      { labelKey: "dashboardWorkflow.headerMenu.astrology", href: "/dashboard/tuvi", icon: StarFour },
      { labelKey: "dashboardWorkflow.headerMenu.fengShui", href: "/dashboard/fengshui", icon: Compass },
      { labelKey: "nav.aiRelationship", href: "/dashboard/ai-relationship", icon: ChatCircleDots },
      { labelKey: "nav.data", href: "/dashboard/data", icon: HardDrives, adminOnly: "family" },
    ],
  },
  {
    labelKey: "nav.administration",
    items: [
      { labelKey: "nav.users", href: "/dashboard/users", icon: UserCircle, adminOnly: "platform" },
      { labelKey: "nav.history", href: "/dashboard/history", icon: ClockCounterClockwise, adminOnly: "family" },
      { labelKey: "nav.settings", href: "/dashboard/settings", icon: Gear, adminOnly: "family" },
      { labelKey: "nav.moderation", href: "/dashboard/moderation", icon: Flag, adminOnly: "family" },
      { labelKey: "dashboardWorkflow.headerMenu.preferences", href: "/dashboard/preferences", icon: GearSix },
    ],
  },
];

export function isNavItemVisible(
  item: NavItem,
  { isAdmin, family }: { isAdmin: boolean; family: { isAdmin: boolean } },
): boolean {
  if (item.adminOnly === "platform") return isAdmin;
  if (item.adminOnly === "family") return family.isAdmin;
  return true;
}
