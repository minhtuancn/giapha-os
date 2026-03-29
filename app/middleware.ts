import { createServerClient } from "@supabase/ssr";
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

type UserRole = "admin" | "editor" | "member";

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

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(new URL("/missing-db-config", request.url));
  }

  // Create Supabase client with cookie handling for session refresh
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // --- Token verification via Supabase Auth (verifies signature server-side) ---
  // Try Supabase SSR session first
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // No valid Supabase session — check for manual access_token (mobile/API clients)
    const authHeader = request.headers.get("authorization");
    const manualToken =
      authHeader?.replace("Bearer ", "") ||
      request.cookies.get("access_token")?.value;

    if (!manualToken) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Verify the manual token via Supabase Auth API (makes server call to validate signature)
    const { data: { user: tokenUser } } = await supabase.auth.getUser(manualToken);

    if (!tokenUser) {
      // Token is invalid or expired — Supabase rejected it
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Token is verified — fetch role and account status from profiles
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active, account_status")
      .eq("id", tokenUser.id)
      .single();

    if (profile && (!profile.is_active || (profile.account_status && profile.account_status !== "active"))) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const userRole: UserRole = (profile?.role as UserRole) || "member";

    // Check role-based access
    if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
      if (userRole !== "admin") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    }

    if (EDITOR_ROUTES.some((route) => pathname.startsWith(route))) {
      if (userRole !== "admin" && userRole !== "editor") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    }

    // Add verified user info to request headers
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-user-id", tokenUser.id);
    requestHeaders.set("x-user-email", tokenUser.email ?? "");
    requestHeaders.set("x-user-role", userRole);

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Supabase SSR session is valid — fetch role and account status from profiles
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, account_status")
    .eq("id", user.id)
    .single();

  if (profile && (!profile.is_active || (profile.account_status && profile.account_status !== "active"))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const userRole: UserRole = (profile?.role as UserRole) || "member";

  // Check role-based access
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  if (EDITOR_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "admin" && userRole !== "editor") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // Add verified user info to request headers
  const requestHeaders = new Headers(response.headers);
  // Copy Set-Cookie headers from the session-refresh response
  response.headers.forEach((value, key) => {
    requestHeaders.append(key, value);
  });

  const finalResponse = NextResponse.next({
    request: {
      headers: new Headers(request.headers),
    },
  });

  // Preserve session cookies from Supabase client
  response.cookies.getAll().forEach((cookie) => {
    finalResponse.cookies.set(cookie.name, cookie.value);
  });

  // Set verified user info headers
  finalResponse.headers.set("x-user-id", user.id);
  finalResponse.headers.set("x-user-email", user.email ?? "");
  finalResponse.headers.set("x-user-role", userRole);

  return finalResponse;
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
