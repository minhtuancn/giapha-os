import { jwtVerify } from 'jose'
import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import type { UserRole } from '@/types'

const PUBLIC_ROUTES = [
  '/login',
  '/setup',
  '/offline',
  '/missing-db-config',
  '/public',
  '/join',
  '/memorial',
  '/about',
  '/docs',
  '/families',
]

const ADMIN_ROUTES = ['/dashboard/users', '/dashboard/settings/bots']

const EDITOR_ROUTES = [
  '/dashboard/settings',
  '/dashboard/members',
  '/dashboard/events',
]

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || (process.env.NODE_ENV === 'production'
    ? (() => { throw new Error('JWT_SECRET must be set in production') })()
    : 'local-dev-secret-change-in-production')
)

async function verifyLocalToken(token: string): Promise<{ id: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET)
    if (!payload.sub || !payload.email) return null

    // Check Redis blacklist (fallback silently in Edge Runtime)
    try {
      const { getRedis } = await import("@/lib/redis/client");
      const redis = getRedis();
      const blacklisted = await redis.get(`bl:${payload.sub}:${token.slice(-16)}`);
      if (blacklisted) return null; // Token da bi logout
    } catch {
      // Redis offline or Edge Runtime — fallback, allow through
    }

    return { id: payload.sub as string, email: payload.email as string }
  } catch {
    return null
  }
}

function roleRedirect(
  pathname: string,
  userRole: UserRole,
  requestUrl: string
): NextResponse | null {
  if (ADMIN_ROUTES.some((r) => pathname.startsWith(r)) && userRole !== 'admin')
    return NextResponse.redirect(new URL('/dashboard', requestUrl))
  if (
    EDITOR_ROUTES.some((r) => pathname.startsWith(r)) &&
    userRole !== 'admin' &&
    userRole !== 'editor'
  )
    return NextResponse.redirect(new URL('/dashboard', requestUrl))
  return null
}

async function getProfileFromDb(userId: string) {
  const db = getDb()
  const { data } = await db
    .from('profiles')
    .select('role, is_active, account_status')
    .eq('id', userId)
    .single()
  return data as { role: string; is_active: boolean; account_status: string } | null
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.next()
  }

  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
  ) {
    return NextResponse.next()
  }

  const authProvider = process.env.AUTH_PROVIDER || 'supabase'

  // ── Local auth (JWT) ──────────────────────────────────────────────────────
  if (authProvider === 'local') {
    const authHeader = request.headers.get('authorization')
    const token =
      authHeader?.replace('Bearer ', '') ||
      request.cookies.get('access_token')?.value

    if (!token) return NextResponse.redirect(new URL('/login', request.url))

    const tokenUser = await verifyLocalToken(token)
    if (!tokenUser) return NextResponse.redirect(new URL('/login', request.url))

    const profile = await getProfileFromDb(tokenUser.id)
    if (
      profile &&
      (!profile.is_active ||
        (profile.account_status && profile.account_status !== 'active'))
    ) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    const userRole: UserRole = (profile?.role as UserRole) || 'member'
    const roleCheck = roleRedirect(pathname, userRole, request.url)
    if (roleCheck) return roleCheck

    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', tokenUser.id)
    requestHeaders.set('x-user-email', tokenUser.email)
    requestHeaders.set('x-user-role', userRole)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  // ── Supabase auth (fallback) ──────────────────────────────────────────────
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(new URL('/missing-db-config', request.url))
  }

  const { createServerClient } = await import('@supabase/ssr')
  let response = NextResponse.next({ request })
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const authHeader = request.headers.get('authorization')
    const manualToken =
      authHeader?.replace('Bearer ', '') ||
      request.cookies.get('access_token')?.value

    if (!manualToken) return NextResponse.redirect(new URL('/login', request.url))

    const {
      data: { user: tokenUser },
    } = await supabase.auth.getUser(manualToken)
    if (!tokenUser) return NextResponse.redirect(new URL('/login', request.url))

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active, account_status')
      .eq('id', tokenUser.id)
      .single()

    if (
      profile &&
      (!profile.is_active ||
        (profile.account_status && profile.account_status !== 'active'))
    ) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    const userRole: UserRole = (profile?.role as UserRole) || 'member'
    const roleCheck = roleRedirect(pathname, userRole, request.url)
    if (roleCheck) return roleCheck

    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-user-id', tokenUser.id)
    requestHeaders.set('x-user-email', tokenUser.email ?? '')
    requestHeaders.set('x-user-role', userRole)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active, account_status')
    .eq('id', user.id)
    .single()

  if (
    profile &&
    (!profile.is_active ||
      (profile.account_status && profile.account_status !== 'active'))
  ) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const userRole: UserRole = (profile?.role as UserRole) || 'member'
  const roleCheck = roleRedirect(pathname, userRole, request.url)
  if (roleCheck) return roleCheck

  const finalResponse = NextResponse.next({
    request: { headers: new Headers(request.headers) },
  })
  response.cookies.getAll().forEach((cookie) =>
    finalResponse.cookies.set(cookie.name, cookie.value)
  )
  finalResponse.headers.set('x-user-id', user.id)
  finalResponse.headers.set('x-user-email', user.email ?? '')
  finalResponse.headers.set('x-user-role', userRole)
  return finalResponse
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/((?!api|_next|static|public|login|setup|offline|missing-db-config|join|memorial).*)',
  ],
}
