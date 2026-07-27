import { jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { UserRole } from "@/types";

const PUBLIC_ROUTES = [
  "/login",
  "/setup",
  "/offline",
  "/missing-db-config",
  "/public",
  "/join",
  "/memorial",
  "/about",
  "/docs",
  "/families",
];

const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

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
): Promise<{ id: string; email: string } | null> {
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

    return { id: payload.sub as string, email: payload.email as string };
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
    userRole !== "admin"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  if (
    EDITOR_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== "admin" &&
    userRole !== "editor"
  )
    return NextResponse.redirect(new URL("/dashboard", requestUrl));
  return null;
}

async function getProfileFromDb(userId: string) {
  const db = getDb();
  const { data, error } = await db
    .from("profiles")
    .select("role, is_active, account_status")
    .eq("id", userId)
    .single();
  console.log(`[PROXY DEBUG] profile query result: userId=${userId}, data=${JSON.stringify(data)}, error=${error}`);
  return data as
    | { role: string; is_active: boolean; account_status: string }
    | null;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  console.log(`[PROXY] pathname=${pathname}, method=${request.method}, hasCookie=${!!request.cookies.get("access_token")?.value}`);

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
      if (tokenUser) {
        const profile = await getProfileFromDb(tokenUser.id);
        if (profile && profile.is_active && profile.account_status === "active") {
          const userRole: UserRole = (profile.role as UserRole) || "member";
          const requestHeaders = new Headers(request.headers);
          requestHeaders.set("x-user-id", tokenUser.id);
          requestHeaders.set("x-user-email", tokenUser.email);
          requestHeaders.set("x-user-role", userRole);
          console.log(`[PROXY] ALLOWED (public, auth): ${pathname} user=${tokenUser.email} role=${userRole}`);
          return NextResponse.next({ request: { headers: requestHeaders } });
        }
      }
    }
    console.log(`[PROXY] ALLOWED (public, no auth): ${pathname}`);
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

  console.log(`[PROXY] token=${token ? "PRESENT (len=" + token.length + ")" : "MISSING"}`);

  if (!token) {
    console.log(`[PROXY] REDIRECT to /login (no token)`);
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const tokenUser = await verifyLocalToken(token);
  if (!tokenUser) {
    console.log(`[PROXY] REDIRECT to /login (invalid token)`);
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const profile = await getProfileFromDb(tokenUser.id);
  if (
    profile &&
    (!profile.is_active ||
      (profile.account_status && profile.account_status !== "active"))
  ) {
    console.log(`[PROXY] REDIRECT to /login (profile inactive)`);
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const userRole: UserRole = (profile?.role as UserRole) || "member";
  const roleCheck = roleRedirect(pathname, userRole, request.url);
  if (roleCheck) return roleCheck;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-user-id", tokenUser.id);
  requestHeaders.set("x-user-email", tokenUser.email);
  requestHeaders.set("x-user-role", userRole);
  console.log(`[PROXY] ALLOWED: ${pathname} user=${tokenUser.email} role=${userRole}`);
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
