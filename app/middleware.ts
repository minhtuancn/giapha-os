import { NextRequest, NextResponse } from "next/server";

// Routes that don't require authentication
const PUBLIC_ROUTES = [
  "/login",
  "/setup",
  "/offline",
  "/missing-db-config",
  "/public",
  "/join",
  "/memorial",
];

// Routes that require admin role
const ADMIN_ROUTES = ["/dashboard/users", "/dashboard/settings/bots"];

// Routes that require editor role or higher
const EDITOR_ROUTES = [
  "/dashboard/settings",
  "/dashboard/members",
  "/dashboard/events",
];

interface JWTPayload {
  userId: string;
  email: string;
  role: "admin" | "editor" | "member";
  iat: number;
  exp: number;
}

function parseJWT(token: string): JWTPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = JSON.parse(Buffer.from(parts[1], "base64").toString());
    return payload as JWTPayload;
  } catch (error) {
    console.error("Failed to parse JWT:", error);
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Skip middleware for public routes
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Skip middleware for API routes and static assets
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
  ) {
    return NextResponse.next();
  }

  // Get JWT token from Authorization header or cookies
  const authHeader = request.headers.get("authorization");
  const token =
    authHeader?.replace("Bearer ", "") ||
    request.cookies.get("access_token")?.value;

  if (!token) {
    // Redirect to login if no token
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const payload = parseJWT(token);

  if (!payload) {
    // Invalid token format
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Check if token is expired
  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
    // Token expired, redirect to login
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Check role-based access
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (payload.role !== "admin") {
      // User doesn't have admin role
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  if (EDITOR_ROUTES.some((route) => pathname.startsWith(route))) {
    if (payload.role !== "admin" && payload.role !== "editor") {
      // User doesn't have editor or admin role
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // Add user info to request headers for use in components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-user-id", payload.userId);
  requestHeaders.set("x-user-email", payload.email);
  requestHeaders.set("x-user-role", payload.role);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return response;
}

export const config = {
  matcher: [
    // Protected routes
    "/dashboard/:path*",
    "/admin/:path*",
    // Exclude public routes and API
    "/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial).*)",
  ],
};
