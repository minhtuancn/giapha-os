import { type NextRequest, NextResponse } from "next/server";
import { resolveRequestUser, verifyLocalToken } from "@/lib/auth/request-user";
import type { UserRole } from "@/types";
import { checkRateLimit, getClientIp } from "@/utils/api/rateLimit";

export { verifyLocalToken };

const PUBLIC_ROUTES = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/setup",
  "/offline",
  "/missing-db-config",
  "/public",
  "/join",
  "/memorial",
  "/groups",
  "/about",
  "/docs",
  "/families",
  "/community",
  "/gia-pha-cong-khai",
  "/nghia-trang",
  "/cham-soc-mo",
  "/ung-ho",
  "/gioi-thieu",
  "/p",
];

const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

const SUPER_ADMIN_ROUTES = ["/admin"];

/** Segment-aware prefix match, so "/p" does not also cover "/persons". */
function matchesRoute(pathname: string, routes: string[]): boolean {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

function isStaticFile(pathname: string): boolean {
  return (
    !matchesRoute(pathname, ["/dashboard", "/admin", "/f"]) &&
    /\.(js|css|png|jpg|jpeg|gif|ico|svg|webp|json|txt|xml|webmanifest|wasm|gz)$/.test(pathname)
  );
}

/**
 * Platform-role guards. Family roles are not in the token, so pages holding
 * family data check them with `getFamilyPermissions` instead.
 */
export function roleRedirect(
  pathname: string,
  userRole: UserRole,
  requestUrl: string,
): NextResponse | null {
  const isSuperAdmin = userRole === "super_admin";
  const isAdmin = userRole === "admin" || isSuperAdmin;

  if (
    (matchesRoute(pathname, ADMIN_ROUTES) && !isAdmin) ||
    (matchesRoute(pathname, SUPER_ADMIN_ROUTES) && !isSuperAdmin)
  ) {
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  }
  return null;
}

/** API reads per minute and address. A dashboard page makes about ten. */
const READS_PER_MINUTE = Number(process.env.API_READS_PER_MINUTE) || 600;

/** Writes have their own, stricter limits in the routes that need one. */
function readLimit(request: NextRequest): NextResponse | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { allowed, resetAt } = checkRateLimit(`read:${getClientIp(request)}`, {
    maxTokens: READS_PER_MINUTE,
    refillRate: 0,
    windowMs: 60_000,
  });
  if (allowed) return null;
  return NextResponse.json(
    { error: "Too many requests", code: "RATE_LIMITED" },
    { status: 429, headers: { "Retry-After": String(Math.ceil((resetAt - Date.now()) / 1000)) } },
  );
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (matchesRoute(pathname, ["/api"]) && !matchesRoute(pathname, ["/api/health"])) {
    return readLimit(request) ?? NextResponse.next();
  }

  if (
    pathname === "/" ||
    matchesRoute(pathname, PUBLIC_ROUTES) ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    isStaticFile(pathname)
  ) {
    return NextResponse.next();
  }

  // Profile claims are embedded in the JWT at login/refresh, so no DB query here.
  const user = await resolveRequestUser(
    request.headers.get("authorization"),
    request.cookies.get("access_token")?.value,
  );
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return roleRedirect(pathname, user.role, request.url) ?? NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/admin",
    "/admin/:path*",
    {
      // Next.js keeps a copy of the body for the proxy and cuts it at 10 MB, so
      // uploads of 1 MB and more stay out. They are writes, which it ignores.
      source: "/api/:path*",
      missing: [{ type: "header", key: "content-length", value: "[1-9][0-9]{6,}" }],
    },
    "/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial).*)",
  ],
};
