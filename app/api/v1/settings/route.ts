import { NextRequest } from "next/server";
import { verifyAuth } from "@/utils/api/auth";
import { getDb } from "@/lib/db";
import { getCorsHeaders } from "@/utils/api/cors";

function jsonResponse(request: Request, data: unknown, status = 200) {
  return Response.json(data, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

function errorResponse(request: Request, error: string, code: string, status: number) {
  return Response.json({ error, code }, { status, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: getCorsHeaders(request, "GET, OPTIONS") });
}

export async function GET(request: NextRequest) {
  const auth = await verifyAuth(request);
  if (!auth.valid) {
    return errorResponse(request, auth.error ?? "Unauthorized", "UNAUTHORIZED", 401);
  }

  try {
    const db = getDb();

    // Return user's role and basic settings
    const { data: profile } = await db
      .from("profiles")
      .select("role, is_active, account_status")
      .eq("id", auth.userId)
      .single();

    const { data: settings } = await db
      .from("family_settings")
      .select("setting_key, setting_value")
      .execute();

    const SENSITIVE_KEYS = new Set([
      "api_key_value",
      "telegram_bot_token",
      "resend_api_key",
      "public_share_token",
    ]);

    const filteredSettings = (settings ?? []).filter(
      (s: any) => !SENSITIVE_KEYS.has(s.setting_key)
    );

    const settingsMap: Record<string, string | null> = {};
    for (const s of filteredSettings) {
      settingsMap[(s as { setting_key: string }).setting_key] = (s as { setting_value: string | null }).setting_value;
    }

    return jsonResponse(request, {
      role: profile?.role || "member",
      is_active: profile?.is_active ?? false,
      account_status: profile?.account_status || "active",
      settings: settingsMap,
    });
  } catch (err) {
    console.error("Error fetching settings:", err);
    return errorResponse(request, "Internal server error", "INTERNAL_ERROR", 500);
  }
}
