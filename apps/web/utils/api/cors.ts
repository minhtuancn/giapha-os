/**
 * CORS configuration for API v1 endpoints.
 * Restricts allowed origins to configured domains instead of wildcard (*).
 */

/** Comma-separated list of allowed origins, or "*" for development. */
const ALLOWED_ORIGINS_ENV = process.env.API_CORS_ALLOWED_ORIGINS ?? "";

function getAllowedOrigins(): string[] {
  if (!ALLOWED_ORIGINS_ENV) return [];
  return ALLOWED_ORIGINS_ENV.split(",").map((o) => o.trim()).filter(Boolean);
}

/**
 * Returns CORS headers for the given request.
 * - If API_CORS_ALLOWED_ORIGINS is not set → deny cross-origin (no ACAO header).
 * - If set to "*" → allow all (development/testing only).
 * - Otherwise → check request Origin against allowlist.
 */
export function getCorsHeaders(
  request: Request,
  methods = "GET, OPTIONS",
): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  };

  const allowedOrigins = getAllowedOrigins();
  const requestOrigin = request.headers.get("origin");

  if (allowedOrigins.length === 0) {
    // No origins configured — omit ACAO header (same-origin only)
    return headers;
  }

  if (allowedOrigins.includes("*")) {
    // Explicit wildcard for development
    headers["Access-Control-Allow-Origin"] = "*";
    return headers;
  }

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    headers["Access-Control-Allow-Origin"] = requestOrigin;
    headers["Vary"] = "Origin";
  }

  return headers;
}
