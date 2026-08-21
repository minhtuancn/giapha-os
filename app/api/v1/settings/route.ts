import { NextRequest, NextResponse } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";
import { getSystemSettings, invalidateSettingsCache } from "@/lib/settings";

function errorResponse(request: Request, error: string, code: string, status: number) {
  return NextResponse.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, PUT, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, PUT, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const _familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  // Admin only — check profile role (system-wide), not family membership role
  if (auth.profileRole !== "admin") {
    return errorResponse(request, "Forbidden", "FORBIDDEN", 403);
  }

  try {
    const settings = await getSystemSettings();
    return NextResponse.json({ data: settings }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, PUT, OPTIONS"),
    });
  } catch (err) {
    console.error("Error fetching system settings:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}

export async function PUT(request: NextRequest) {
  const familyId = request.headers ? request.headers.get("x-family-id") || undefined : undefined;
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  // Admin only — check profile role (system-wide), not family membership role
  if (auth.profileRole !== "admin") {
    return errorResponse(request, "Forbidden", "FORBIDDEN", 403);
  }

  try {
    const body = await request.json();
    const { category, values } = body;

    if (!category || !values) {
      return errorResponse(request, "Missing category or values", "INVALID_INPUT", 400);
    }

    const db = getDb(familyId);

    // Validate category (general, localization, currency, calendar)
    const validCategories = ["general", "localization", "currency", "calendar", "platform"];
    if (!validCategories.includes(category)) {
      return errorResponse(request, "Invalid category", "INVALID_INPUT", 400);
    }

    // Get existing settings for this category to merge
    const existing = await db
      .from("system_settings")
      .select("value")
      .eq("key", category)
      .maybeSingle();

    const merged = existing.data
      ? { ...(existing.data.value as any), ...values }
      : values;

    const { error } = await db
      .from("system_settings")
      .upsert({
        key: category,
        value: merged,
        updated_at: new Date().toISOString(),
      }, { onConflict: "key" })
      .execute();

    if (error) {
      throw new Error(error);
    }

    invalidateSettingsCache();

    return NextResponse.json({ data: { key: category, value: merged } }, {
      status: 200,
      headers: getCorsHeaders(request, "GET, PUT, OPTIONS"),
    });
  } catch (err: any) {
    console.error("Error updating system settings:", err);
    return errorResponse(request, err.message || "Internal server error", "INTERNAL_ERROR", 500);
  }
}
