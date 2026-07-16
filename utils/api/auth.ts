import { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";

interface AuthResult {
  valid: boolean;
  userId?: string;
  userRole?: string;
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

    // Fetch user role from profile
    const db = getDb();
    const { data: profile } = await db
      .from("profiles")
      .select("role, account_status, family_id")
      .eq("id", user.id)
      .single();

    // Check if account is suspended or deleted
    if (!profile || profile.account_status !== "active") {
      return {
        valid: false,
        error: "Account is not active",
      };
    }

    return {
      valid: true,
      userId: user.id,
      userRole: profile?.role || "member",
      familyId: (profile as any)?.family_id ?? undefined,
    };
  } catch (error) {
    console.error("Auth verification error:", error);
    return {
      valid: false,
      error: "Token verification failed",
    };
  }
}
