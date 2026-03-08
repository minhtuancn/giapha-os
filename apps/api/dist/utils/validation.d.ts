import { z } from 'zod';
/**
 * Registration request schema
 */
export declare const registerSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
    firstName: z.ZodString;
    lastName: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
    firstName: string;
    lastName?: string | undefined;
}, {
    email: string;
    password: string;
    firstName: string;
    lastName?: string | undefined;
}>;
export type RegisterRequest = z.infer<typeof registerSchema>;
/**
 * Registration response schema
 */
export declare const registerResponseSchema: z.ZodObject<{
    user: z.ZodObject<{
        id: z.ZodString;
        email: z.ZodString;
        firstName: z.ZodString;
        lastName: z.ZodNullable<z.ZodString>;
        role: z.ZodString;
        createdAt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    }, {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    }>;
    accessToken: z.ZodString;
    refreshToken: z.ZodString;
}, "strip", z.ZodTypeAny, {
    user: {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    };
    accessToken: string;
    refreshToken: string;
}, {
    user: {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    };
    accessToken: string;
    refreshToken: string;
}>;
export type RegisterResponse = z.infer<typeof registerResponseSchema>;
/**
 * Login request schema
 */
export declare const loginSchema: z.ZodObject<{
    email: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
    password: string;
}, {
    email: string;
    password: string;
}>;
export type LoginRequest = z.infer<typeof loginSchema>;
/**
 * Login response schema
 */
export declare const loginResponseSchema: z.ZodObject<{
    user: z.ZodObject<{
        id: z.ZodString;
        email: z.ZodString;
        firstName: z.ZodString;
        lastName: z.ZodNullable<z.ZodString>;
        role: z.ZodString;
        createdAt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    }, {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    }>;
    accessToken: z.ZodString;
    refreshToken: z.ZodString;
}, "strip", z.ZodTypeAny, {
    user: {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    };
    accessToken: string;
    refreshToken: string;
}, {
    user: {
        id: string;
        email: string;
        role: string;
        firstName: string;
        lastName: string | null;
        createdAt: string;
    };
    accessToken: string;
    refreshToken: string;
}>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
/**
 * Refresh token request schema
 */
export declare const refreshSchema: z.ZodObject<{
    refreshToken: z.ZodString;
}, "strip", z.ZodTypeAny, {
    refreshToken: string;
}, {
    refreshToken: string;
}>;
export type RefreshRequest = z.infer<typeof refreshSchema>;
/**
 * Refresh token response schema
 */
export declare const refreshResponseSchema: z.ZodObject<{
    accessToken: z.ZodString;
}, "strip", z.ZodTypeAny, {
    accessToken: string;
}, {
    accessToken: string;
}>;
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;
/**
 * Logout request schema
 */
export declare const logoutSchema: z.ZodObject<{
    refreshToken: z.ZodString;
}, "strip", z.ZodTypeAny, {
    refreshToken: string;
}, {
    refreshToken: string;
}>;
export type LogoutRequest = z.infer<typeof logoutSchema>;
/**
 * Logout response schema
 */
export declare const logoutResponseSchema: z.ZodObject<{
    success: z.ZodBoolean;
}, "strip", z.ZodTypeAny, {
    success: boolean;
}, {
    success: boolean;
}>;
export type LogoutResponse = z.infer<typeof logoutResponseSchema>;
/**
 * Forgot password request schema
 */
export declare const forgotPasswordSchema: z.ZodObject<{
    email: z.ZodString;
}, "strip", z.ZodTypeAny, {
    email: string;
}, {
    email: string;
}>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>;
/**
 * Forgot password response schema
 */
export declare const forgotPasswordResponseSchema: z.ZodObject<{
    message: z.ZodString;
}, "strip", z.ZodTypeAny, {
    message: string;
}, {
    message: string;
}>;
export type ForgotPasswordResponse = z.infer<typeof forgotPasswordResponseSchema>;
/**
 * Reset password request schema
 */
export declare const resetPasswordSchema: z.ZodObject<{
    token: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    password: string;
    token: string;
}, {
    password: string;
    token: string;
}>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;
/**
 * Reset password response schema
 */
export declare const resetPasswordResponseSchema: z.ZodObject<{
    message: z.ZodString;
}, "strip", z.ZodTypeAny, {
    message: string;
}, {
    message: string;
}>;
export type ResetPasswordResponse = z.infer<typeof resetPasswordResponseSchema>;
/**
 * Current user response schema
 */
export declare const currentUserResponseSchema: z.ZodObject<{
    id: z.ZodString;
    email: z.ZodString;
    firstName: z.ZodString;
    lastName: z.ZodNullable<z.ZodString>;
    role: z.ZodString;
    createdAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    email: string;
    role: string;
    firstName: string;
    lastName: string | null;
    createdAt: string;
}, {
    id: string;
    email: string;
    role: string;
    firstName: string;
    lastName: string | null;
    createdAt: string;
}>;
export type CurrentUserResponse = z.infer<typeof currentUserResponseSchema>;
//# sourceMappingURL=validation.d.ts.map