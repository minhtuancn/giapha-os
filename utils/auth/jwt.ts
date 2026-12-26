/**
 * JWT Token Management
 * Handles storage, retrieval, expiration checking, and parsing of JWT tokens
 *
 * "Remember me" behavior:
 *   - rememberMe=true  → localStorage (persistent) + cookie 7d
 *   - rememberMe=false → sessionStorage (session-only) + cookie no max-age
 *   - getAccessToken() reads localStorage first, then sessionStorage as fallback
 */

const ACCESS_TOKEN_KEY = 'giapha_access_token';
const REFRESH_TOKEN_KEY = 'giapha_refresh_token';
const REMEMBER_ME_KEY = 'giapha_remember_me';

interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  familyId?: string;
  iat: number;
  exp: number;
}

/**
 * Parse JWT payload without verification
 * Only safe because we trust tokens from our own server
 */
export function parseToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const payload = JSON.parse(atob(parts[1]));
    return payload;
  } catch (error) {
    console.error('Failed to parse token:', error);
    return null;
  }
}

/**
 * Without "remember me" the tokens are in sessionStorage, which a new tab does
 * not have, while the cookie is shared: without this the new tab would find no
 * token and sign every tab out.
 */
function readCookie(name: string): string | null {
  const entry = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return entry?.slice(name.length + 1) || null;
}

/**
 * Get access token — localStorage, then sessionStorage, then the cookie
 */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY) || readCookie('access_token');
}

/**
 * Get refresh token — localStorage, then sessionStorage, then the cookie
 */
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY) || readCookie('refresh_token');
}

/**
 * Get remember-me preference
 */
export function getRememberMe(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem(REMEMBER_ME_KEY) !== 'false';
}

/**
 * Store tokens in the appropriate storage and cookies (for SSR middleware).
 * @param rememberMe - if true, persist in localStorage + 7d cookie; else sessionStorage + session cookie
 */
export function setTokens(accessToken: string, refreshToken: string, rememberMe: boolean = true): void {
  if (typeof window === 'undefined') return;
  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem(ACCESS_TOKEN_KEY, accessToken);
  storage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? 'true' : 'false');

  // Also set as cookies so Next.js proxy can read them server-side
  // SameSite=Lax: allows cookie on top-level navigation (address bar, link clicks)
  // while still blocking cross-site API/fetch requests (CSRF protection)
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  const maxAge = rememberMe ? 7 * 24 * 3600 : undefined; // 7d or session cookie
  const maxAgeStr = maxAge ? `; max-age=${maxAge}` : '';
  document.cookie = `access_token=${accessToken}; path=/; SameSite=Lax${maxAgeStr}${secure}`;
  document.cookie = `refresh_token=${refreshToken}; path=/; SameSite=Lax${maxAgeStr}${secure}`;
}

/**
 * Clear both tokens from localStorage, sessionStorage, and cookies
 */
export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(REMEMBER_ME_KEY);
  document.cookie = 'access_token=; path=/; max-age=0';
  document.cookie = 'refresh_token=; path=/; max-age=0';
}

/**
 * Check if a token is expired
 */
export function isTokenExpired(token: string | null): boolean {
  if (!token) return true;

  const payload = parseToken(token);
  if (!payload) return true;

  // Add 60 second buffer to consider token expired before actual expiry
  const now = Math.floor(Date.now() / 1000);
  return payload.exp <= now + 60;
}

/**
 * Get expiration time of a token
 */
export function getTokenExpiry(token: string | null): Date | null {
  if (!token) return null;

  const payload = parseToken(token);
  if (!payload) return null;

  return new Date(payload.exp * 1000);
}

/**
 * Check if access token is valid and not expired
 */
export function isAccessTokenValid(): boolean {
  const token = getAccessToken();
  return !!token && !isTokenExpired(token);
}

/**
 * Get time until access token expires (in seconds)
 */
export function getTimeUntilExpiry(): number {
  const token = getAccessToken();
  if (!token) return 0;

  const payload = parseToken(token);
  if (!payload) return 0;

  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, payload.exp - now);
}

/**
 * Check if token should be refreshed (less than 5 minutes remaining)
 */
export function shouldRefreshToken(): boolean {
  return getTimeUntilExpiry() < 300; // 5 minutes
}

/**
 * Get current user from access token
 */
export function getCurrentUser(): Partial<TokenPayload> | null {
  const token = getAccessToken();
  if (!token || isTokenExpired(token)) return null;

  return parseToken(token);
}
