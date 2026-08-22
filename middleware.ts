import { jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";
import type { UserRole } from "@/types";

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
];

const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

const SUPER_ADMIN_ROUTES = ["/admin"];

const EDITOR_ROUTES = [
  "/dashboard/settings",
  "/dashboard/members",
  "/dashboard/events",
];

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    (process.env.NODE_ENV === "production"
      ? (() => {
          throw new Error("JWT_SECRET must be set in production");
        })()
      : "local-dev-secret-change-in-production"),
);

export async function verifyLocalToken(
  token: string,
): Promise<{ id: string; email: string; role?: string; is_active?: boolean; account_status?: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (!payload.sub || !payload.email) return null;

    // Check Redis blacklist
    try {
      if (process.env.NEXT_RUNTIME !== 'edge') {
        const { getRedis } = await import("@/lib/redis/client");
        const redis = getRedis();
        const blacklisted = await redis.get(`bl:${payload.sub}:${token.slice(-16)}`);
        if (blacklisted) return null; // Token đã bị logout
      }
    } catch {
      // Redis offline — fallback: cho phép đi tiếp
    }

    return {
      id: payload.sub as string,
      email: payload.email as string,
      role: payload.role as string | undefined,
      is_active: payload.is_active as boolean | undefined,
      account_status: payload.account_status as string | undefined,
    };
  } catch {
    return null;
  }
}

export function roleRedirect(
  pathname: string,
  userRole: UserRole,
  requestUrl: string,
): NextResponse | null {
  if (
    ADMIN_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "admin" &&
    userRole !== "super_admin"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  if (
    SUPER_ADMIN_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "super_admin"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  if (
    EDITOR_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "admin" &&
    userRole !== "super_admin" &&
    userRole !== "editor"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  return null;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname === "/") {
    return NextResponse.next();
  }

  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    // For public routes, still verify token and set auth headers
    // so Server Components that call getUser() work for logged-in users
    const authHeader = request.headers.get("authorization");
    const token =
      authHeader?.replace("Bearer ", "") ||
      request.cookies.get("access_token")?.value;

    if (token) {
      const tokenUser = await verifyLocalToken(token);
      if (tokenUser && tokenUser.role) {
        // Read profile status from JWT claims (embedded at login/refresh)
        const isActive = tokenUser.is_active !== false;
        const accountActive = !tokenUser.account_status || tokenUser.account_status === "active";
        if (isActive && accountActive) {
          const userRole: UserRole = (tokenUser.role as UserRole) || "member";
          const requestHeaders = new Headers(request.headers);
          requestHeaders.set("x-user-id", tokenUser.id);
          requestHeaders.set("x-user-email", tokenUser.email);
          requestHeaders.set("x-user-role", userRole);
          return NextResponse.next({ request: { headers: requestHeaders } });
        }
      }
    }
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
  ) {
    return NextResponse.next();
  }

  const authHeader = request.headers.get("authorization");
  const token =
    authHeader?.replace("Bearer ", "") ||
    request.cookies.get("access_token")?.value;

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const tokenUser = await verifyLocalToken(token);
  if (!tokenUser) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Profile claims are embedded in JWT at login/refresh time
  // (Edge middleware cannot use Prisma to query DB)
  const isActive = tokenUser.is_active !== false;
  const accountActive = !tokenUser.account_status || tokenUser.account_status === "active";
  if (!isActive || !accountActive) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const userRole: UserRole = (tokenUser.role as UserRole) || "member";

  // Skip EDITOR/ADMIN route guards when ?family= param is present.
  // Family-scoped pages (e.g. /f/[slug]/members) already verify family membership
  // in their server component before redirecting to /dashboard/* with ?family=.
  const hasFamilyParam = request.nextUrl.searchParams.has("family");
  if (!hasFamilyParam) {
    const roleCheck = roleRedirect(pathname, userRole, request.url);
    if (roleCheck) return roleCheck;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-user-id", tokenUser.id);
  requestHeaders.set("x-user-email", tokenUser.email);
  requestHeaders.set("x-user-role", userRole);
  return NextResponse.next({ request: { headers: requestHeaders } });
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
