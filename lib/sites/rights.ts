import type { ProposalKind } from "./values";

export interface Deciders {
  /** Runs the whole deployment. */
  platform: boolean;
  userId: string;
  /** Families the user is owner or admin of. */
  families: Set<string>;
}

/**
 * Who decides about a shared cemetery: the platform, its manager, and the admins
 * of families with an area in it. Any family can add an area, so once there is a
 * manager the others only decide about graves.
 */
export function mayDecide(
  who: Deciders,
  about: { kind: ProposalKind; familyId?: string | null; site?: { managerId: string | null; familyIds: string[] } | null },
): boolean {
  if (who.platform) return true;
  if (about.kind === "site") return Boolean(about.familyId && who.families.has(about.familyId));
  if (!about.site) return false;
  if (about.site.managerId === who.userId) return true;
  if ((about.kind === "details" || about.kind === "drawing") && about.site.managerId) return false;
  return about.site.familyIds.some((family) => who.families.has(family));
}
