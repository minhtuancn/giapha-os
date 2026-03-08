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
export declare function generateAccessTokenPayload(userId: string, role: string): TokenPayload;
/**
 * Generate refresh token payload (expires in 30 days)
 */
export declare function generateRefreshTokenPayload(userId: string): TokenPayload;
/**
 * Generate a unique token for password reset or email verification
 * Used for one-time tokens that are not JWTs (simple random strings)
 */
export declare function generateResetToken(): string;
/**
 * Calculate token expiry date in ISO format
 * @param expirySeconds Number of seconds from now
 */
export declare function getTokenExpiry(expirySeconds: number): Date;
/**
 * Verify token expiry (for password reset tokens stored in DB)
 * @param expiryDate The expiry date from database
 * @returns true if token is still valid (not expired)
 */
export declare function isTokenValid(expiryDate: Date): boolean;
//# sourceMappingURL=jwt.d.ts.map