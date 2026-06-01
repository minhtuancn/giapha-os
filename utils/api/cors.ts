import { NextRequest, NextResponse } from "next/server";

const HARDCODED_ORIGINS = [
  "http://localhost:3000",
  "https://giapha.os",
  "https://www.giapha.os",
];

const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization, x-api-key, X-CSRF-Token";
const MAX_AGE = "86400";

const ALLOWED_ORIGINS_ENV = process.env.API_CORS_ALLOWED_ORIGINS ?? "";

function getAllowedOrigins(): string[] {
  if (ALLOWED_ORIGINS_ENV) {
    const parsed = ALLOWED_ORIGINS_ENV.split(",").map((o) => o.trim()).filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  return HARDCODED_ORIGINS;
}

export function getCorsHeaders(
  request: Request,
  methods = "GET, OPTIONS",
): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Max-Age": MAX_AGE,
  };

  const allowedOrigins = getAllowedOrigins();
  const requestOrigin = request.headers.get("origin");

  if (allowedOrigins.includes("*")) {
    headers["Access-Control-Allow-Origin"] = "*";
    return headers;
  }

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    headers["Access-Control-Allow-Origin"] = requestOrigin;
    headers["Vary"] = "Origin";
  }

  return headers;
}

export function handleCors(request: NextRequest): NextResponse | null {
  if (request.method !== "OPTIONS") return null;
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, "GET, POST, PUT, PATCH, DELETE, OPTIONS"),
  });
}
