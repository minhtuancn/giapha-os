/**
 * JWT Token Management
 * Handles storage, retrieval, expiration checking, and parsing of JWT tokens
 */

const ACCESS_TOKEN_KEY = 'giapha_access_token';
const REFRESH_TOKEN_KEY = 'giapha_refresh_token';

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
 * Get access token from localStorage
 */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Get refresh token from localStorage
 */
export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * Store tokens in localStorage and cookies (for SSR middleware)
 */
export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  // Also set as cookies so Next.js proxy can read them server-side
  // SameSite=Lax: allows cookie on top-level navigation (address bar, link clicks)
  // while still blocking cross-site API/fetch requests (CSRF protection)
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  const maxAge7d = 7 * 24 * 3600; // 7 days — matches refresh token lifetime
  document.cookie = `access_token=${accessToken}; path=/; max-age=${maxAge7d}; SameSite=Lax${secure}`;
  document.cookie = `refresh_token=${refreshToken}; path=/; max-age=${maxAge7d}; SameSite=Lax${secure}`;
}

/**
 * Clear both tokens from localStorage and cookies
 */
export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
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
