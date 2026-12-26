import { type NextRequest, NextResponse } from "next/server";
import { resolveRequestUser, verifyLocalToken } from "@/lib/auth/request-user";
import type { UserRole } from "@/types";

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
    /\.(js|css|png|jpg|jpeg|gif|ico|svg|webp|json|txt|xml|webmanifest)$/.test(pathname)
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

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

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
    "/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial).*)",
  ],
};
