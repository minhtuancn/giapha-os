import { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";

export interface AuthResult {
  valid: boolean;
  userId?: string;
  userRole?: string;
  profileRole?: string;
  familyId?: string;
  /** All family ids the user is a member of (empty for admins without membership). */
  familyIds?: string[];
  error?: string;
}

/**
 * Verify JWT token from Authorization header.
 * Supports: Bearer <token>
 *
 * Tenant enforcement:
 * - If the request carries an "x-family-id" header, the user MUST be a member
 *   of that family, otherwise the token is rejected (valid: false). This
 *   closes the IDOR where a client could set any family id.
 * - When no header is present, familyId resolves to the user's single
 *   membership, or stays undefined for multi-family users. Callers MUST then
 *   check record-level access via `hasFamilyAccess` before returning data.
 */
export async function verifyAuth(request: NextRequest): Promise<AuthResult> {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return {
        valid: false,
        error: "Missing or invalid Authorization header",
      };
    }

    const token = authHeader.substring(7);
    if (!token) {
      return {
        valid: false,
        error: "Empty bearer token",
      };
    }

    // Verify token using the configured auth provider
    const auth = getAuth();
    const { user, error } = await auth.getUser(token);

    if (error || !user) {
      return {
        valid: false,
        error: "Invalid or expired token",
      };
    }

    const db = getDb();
    const { data: profile } = await db
      .from("profiles")
      .select("role, account_status, is_active")
      .eq("id", user.id)
      .single();

    if (!profile || profile.account_status !== "active" || profile.is_active === false) {
      return {
        valid: false,
        error: "Account is not active",
      };
    }

    const { data: memberships } = await db
      .from("family_members")
      .select("family_id, role")
      .eq("user_id", user.id)
      .execute() as { data: Array<{ family_id: string; role: string }> | null };

    const membershipList = (memberships ?? []) as Array<{ family_id: string; role: string }>;
    const familyIds = membershipList.map((m) => m.family_id);

    const requestedFamilyId = request.headers.get("x-family-id");
    if (requestedFamilyId) {
      const membership = membershipList.find(
        (candidate) => candidate.family_id === requestedFamilyId,
      );
      if (!membership) {
        return {
          valid: false,
          error: "Not a member of this family",
        };
      }
      return {
        valid: true,
        userId: user.id,
        userRole: membership.role,
        profileRole: profile.role ?? "member",
        familyId: membership.family_id,
        familyIds,
      };
    }

    const singleMembership = membershipList.length === 1 ? membershipList[0] : undefined;
    return {
      valid: true,
      userId: user.id,
      userRole: singleMembership?.role ?? profile.role ?? "member",
      profileRole: profile.role ?? "member",
      familyId: singleMembership?.family_id,
      familyIds,
    };
  } catch (error) {
    console.error("Auth verification error:", error);
    return {
      valid: false,
      error: "Token verification failed",
    };
  }
}

/**
 * Record-level tenant check: true when the caller may access data owned by
 * `familyId`. When verifyAuth resolved a single family, that is authoritative.
 * Otherwise the record family must be one of the caller memberships.
 */
export function hasFamilyAccess(auth: AuthResult, familyId: string | null | undefined): boolean {
  if (!familyId) return false;
  if (auth.familyId) return auth.familyId === familyId;
  return auth.familyIds?.includes(familyId) ?? false;
}

/**
 * Resolve the authenticated family context for family-scoped routes.
 * Returns { familyId, auth } when the caller is authenticated and has a
 * resolved family (either via a valid x-family-id header or single
 * membership). Returns { error } otherwise — routes MUST use this instead of
 * trusting a client-supplied family id.
 */
export async function requireFamilyContext(request: NextRequest): Promise<
  | { familyId: string; auth: AuthResult }
  | { error: { message: string; status: number } }
> {
  const auth = await verifyAuth(request);
  if (!auth.valid) return { error: { message: auth.error ?? "Unauthorized", status: 401 } };
  if (!auth.familyId) {
    return { error: { message: "Missing family context — use the family switcher or include x-family-id", status: 403 } };
  }
  return { familyId: auth.familyId, auth };
}
