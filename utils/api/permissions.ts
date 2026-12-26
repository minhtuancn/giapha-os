// Family-level permissions for API routes. Pure functions over the verified
// auth result, so every route answers "may this caller do X?" the same way.

import type { AuthResult } from "./auth";

type Caller = Pick<AuthResult, "familyId" | "familyIds" | "userRole" | "profileRole">;

/** Administrator of the whole deployment, as opposed to one family. */
export function isPlatformAdmin(auth: Pick<AuthResult, "profileRole">): boolean {
  return auth.profileRole === "admin" || auth.profileRole === "super_admin";
}

/**
 * Families the caller may touch: the active family when one is resolved,
 * otherwise every membership. Pass this to `getDb` in every family route. An
 * empty array is a valid scope that matches nothing.
 */
export function tenantScope(auth: Caller): string[] {
  return auth.familyId ? [auth.familyId] : (auth.familyIds ?? []);
}

/** May manage the family: settings, invitations, integrations, moderation. */
export function isFamilyAdmin(auth: Caller): boolean {
  return auth.userRole === "owner" || auth.userRole === "admin" || isPlatformAdmin(auth);
}

/** May change genealogy content: members, relationships, branches, graves. */
export function isFamilyEditor(auth: Caller): boolean {
  return isFamilyAdmin(auth) || auth.userRole === "editor" || auth.profileRole === "editor";
}
