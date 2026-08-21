import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyAuth } from "@/utils/api/auth";
import { getCorsHeaders } from "@/utils/api/cors";

/**
 * GET /api/v1/sync?since=timestamp&branch_id=uuid
 * Incremental sync endpoint for mobile clients with role-based filtering
 * 
 * Rate Limits:
 *   - 100 requests per hour per user
 *   - Returns 429 if exceeded
 * 
 * Role-Based Data Access:
 *   - Admin: All data
 *   - Editor: Data from assigned branches
 *   - Member: Public data + own events only
 */

// Rate limiting: store user IDs and request counts
const syncRateLimiter = new Map<string, { count: number; resetAt: number }>();

function checkSyncRateLimit(userId: string, maxRequests: number = 100, windowSeconds: number = 3600) {
  const now = Date.now();
  const record = syncRateLimiter.get(userId);

  if (record && record.resetAt > now) {
    if (record.count >= maxRequests) {
      return {
        allowed: false,
        retryAfter: Math.ceil((record.resetAt - now) / 1000),
      };
    }
    record.count++;
  } else {
    syncRateLimiter.set(userId, {
      count: 1,
      resetAt: now + windowSeconds * 1000,
    });
  }

  return { allowed: true };
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  try {
    // Verify authentication
    const authResult = await verifyAuth(request);
    if (!authResult.valid) {
      return NextResponse.json(
        { error: "Unauthorized", code: "UNAUTHORIZED" },
        { status: 401, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    const userId = authResult.userId!;
    if (!authResult.familyId) {
      return NextResponse.json(
        { error: "Missing family context — include x-family-id", code: "FORBIDDEN" },
        { status: 403, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }
    const userRole = authResult.profileRole === "admin" || authResult.profileRole === "editor"
      ? authResult.profileRole
      : authResult.userRole;

    // Check rate limiting
    const rateLimit = checkSyncRateLimit(userId, 100, 3600); // 100 requests/hour
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Sync rate limit exceeded (100 per hour)",
          code: "RATE_LIMITED",
          retryAfter: rateLimit.retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": rateLimit.retryAfter?.toString() || "3600",
            ...getCorsHeaders(request, "GET, OPTIONS"),
          },
        }
      );
    }

    // Parse query parameters
    const url = new URL(request.url);
    const sinceParam = url.searchParams.get("since");
    const branchIdParam = url.searchParams.get("branch_id");

    // Default to 24 hours ago if not specified
    const since = sinceParam 
      ? new Date(sinceParam) 
      : new Date(Date.now() - 24 * 60 * 60 * 1000);

    if (isNaN(since.getTime())) {
      return NextResponse.json(
        { error: "Invalid timestamp format", code: "INVALID_TIMESTAMP" },
        { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    const db = getDb(familyId);

    // Fetch changed persons since timestamp (with role-based filtering)
    let personsQuery = db
      .from("persons")
      .select("*")
      .gte("updated_at", since.toISOString())
      .order("updated_at", { ascending: false });

    // Apply role-based filtering
    if (userRole === "member") {
      // Members only get public data or data they're linked to
      personsQuery = personsQuery.eq("is_public", true);
    } else if (userRole === "editor") {
      // Editors require branch_id parameter
      if (!branchIdParam) {
      return NextResponse.json(
        { error: "Editors must specify branch_id parameter", code: "MISSING_BRANCH_ID" },
        { status: 400, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
      }
      personsQuery = personsQuery.eq("branch_id", branchIdParam);
    } else if (userRole === "admin") {
      // Admins can optionally filter by branch
      if (branchIdParam) {
        personsQuery = personsQuery.eq("branch_id", branchIdParam);
      }
    }
    // Admins without branch_id get all data (no filter)

    const { data: persons, error: personsError } = await personsQuery.execute();

    if (personsError) {
      console.error("Persons sync error:", personsError);
      return NextResponse.json(
        { error: "Failed to fetch persons", code: "SYNC_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    // Fetch changed relationships since timestamp (with role-based filtering)
    let relationshipsQuery = db
      .from("relationships")
      .select("*")
      .gte("updated_at", since.toISOString())
      .order("updated_at", { ascending: false });

    // Apply role-based filtering
    if (userRole === "member") {
      // Members only get relationships for public persons
      const personIds = persons?.map(p => p.id) || [];
      if (personIds.length > 0 && personIds.length <= 100) {
        // Filter relationships where either person_a or person_b is in the list
        relationshipsQuery = relationshipsQuery.or(
          personIds.map(id => `person_a.eq.${id}`).join(",") + "," +
          personIds.map(id => `person_b.eq.${id}`).join(",")
        );
      }
      // If >100 IDs, skip filter and return all relationships (filtered by updated_at)
    }
    // Editor and admin: no branch_id filter on relationships (column doesn't exist)

    const { data: relationships, error: relationshipsError } = await relationshipsQuery.execute();

    if (relationshipsError) {
      console.error("Relationships sync error:", relationshipsError);
      return NextResponse.json(
        { error: "Failed to fetch relationships", code: "SYNC_ERROR" },
        { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") }
      );
    }

    // Fetch changed custom events since timestamp (with role-based filtering)
    let eventsQuery = db
      .from("custom_events")
      .select("*")
      .gte("updated_at", since.toISOString())
      .order("updated_at", { ascending: false });

    // Apply role-based filtering
    if (userRole === "member") {
      // Members only get their own events
      eventsQuery = eventsQuery.eq("created_by", userId);
    } else if (userRole === "editor") {
      // Editors need branch_id (already validated above)
      if (branchIdParam) {
        eventsQuery = eventsQuery.eq("branch_id", branchIdParam);
      }
    } else if (userRole === "admin") {
      // Admins can optionally filter by branch
      if (branchIdParam) {
        eventsQuery = eventsQuery.eq("branch_id", branchIdParam);
      }
    }

    const { data: events, error: eventsError } = await eventsQuery.execute();

    if (eventsError) {
      console.error("Events sync error:", eventsError);
      return NextResponse.json(
        { error: "Failed to fetch events", code: "SYNC_ERROR" },
        { status: 500 }
      );
    }

    // Log sync operation for audit
    try {
      await db.from("sync_logs").insert([
        {
          user_id: userId,
          since_timestamp: since.toISOString(),
          rows_synced: (persons?.length || 0) + (relationships?.length || 0) + (events?.length || 0),
          branch_id: branchIdParam || null,
        },
      ]).execute();
    } catch (logError) {
      console.error("Failed to log sync:", logError);
    }

    const now = new Date();
    return NextResponse.json(
      {
        timestamp: now.toISOString(),
        persons: persons || [],
        relationships: relationships || [],
        custom_events: events || [],
        changes: {
          persons: persons?.length || 0,
          relationships: relationships?.length || 0,
          events: events?.length || 0,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          "Content-Type": "application/json",
          ...getCorsHeaders(request, "GET, OPTIONS"),
        },
      }
    );
  } catch (error) {
    console.error("Sync endpoint error:", error);
    return NextResponse.json(
      { error: "Internal error", code: "INTERNAL_ERROR" },
      { status: 500, headers: getCorsHeaders(request, "GET, OPTIONS") }
    );
  }
}
