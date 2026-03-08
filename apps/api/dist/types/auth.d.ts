/**
 * Authentication-related types
 */
export interface AuthUser {
    id: string;
    email: string;
    firstName: string;
    lastName: string | null;
    role: string;
    createdAt: Date;
}
export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
}
export interface TokenPayload {
    userId: string;
    role: string;
}
export interface JWTPayload extends TokenPayload {
    iat: number;
    exp: number;
}
//# sourceMappingURL=auth.d.ts.map