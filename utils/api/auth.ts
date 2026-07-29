import { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface AuthResult {
  valid: boolean;
  userId?: string;
  userRole?: string;
  profileRole?: string;
  familyId?: string;
  error?: string;
}

/**
 * Verify JWT token from Authorization header
 * Supports: Bearer <token>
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
      .select("role, account_status")
      .eq("id", user.id)
      .single();

    if (!profile || profile.account_status !== "active") {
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
    const requestedFamilyId = request.headers.get("x-family-id");
    const membership = requestedFamilyId
      ? memberships?.find((candidate) => candidate.family_id === requestedFamilyId)
      : memberships?.length === 1 ? memberships[0] : undefined;

    return {
      valid: true,
      userId: user.id,
      userRole: membership?.role ?? profile.role ?? "member",
      profileRole: profile.role ?? "member",
      familyId: membership?.family_id,
    };
  } catch (error) {
    console.error("Auth verification error:", error);
    return {
      valid: false,
      error: "Token verification failed",
    };
  }
}
