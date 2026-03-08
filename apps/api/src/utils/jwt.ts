import { v4 as uuidv4 } from 'uuid';

/**
 * JWT token payload structure
 */
export interface TokenPayload {
  userId: string;
  role: 'admin' | 'editor' | 'viewer' | 'user';
  iat?: number;
  exp?: number;
}

/**
 * Generate access token payload (expires in 15 minutes)
 */
export function generateAccessTokenPayload(userId: string, role: string): TokenPayload {
  return {
    userId,
    role: (role as any) || 'user',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 15 * 60, // 15 minutes
  };
}

/**
 * Generate refresh token payload (expires in 30 days)
 */
export function generateRefreshTokenPayload(userId: string): TokenPayload {
  return {
    userId,
    role: 'user',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60, // 30 days
  };
}

/**
 * Generate a unique token for password reset or email verification
 * Used for one-time tokens that are not JWTs (simple random strings)
 */
export function generateResetToken(): string {
  return uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '');
}

/**
 * Calculate token expiry date in ISO format
 * @param expirySeconds Number of seconds from now
 */
export function getTokenExpiry(expirySeconds: number): Date {
  return new Date(Date.now() + expirySeconds * 1000);
}

/**
 * Verify token expiry (for password reset tokens stored in DB)
 * @param expiryDate The expiry date from database
 * @returns true if token is still valid (not expired)
 */
export function isTokenValid(expiryDate: Date): boolean {
  return expiryDate > new Date();
}
