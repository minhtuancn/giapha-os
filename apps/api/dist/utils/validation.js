import { z } from 'zod';
/**
 * Email validation schema
 */
const emailSchema = z.string().email('Invalid email address');
/**
 * Password validation schema
 * Must be at least 8 characters with uppercase, digit, and special character
 */
const passwordSchema = z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain uppercase letter')
    .regex(/[0-9]/, 'Password must contain digit')
    .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/, 'Password must contain special character');
/**
 * Registration request schema
 */
export const registerSchema = z.object({
    email: emailSchema,
    password: passwordSchema,
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().optional(),
});
/**
 * Registration response schema
 */
export const registerResponseSchema = z.object({
    user: z.object({
        id: z.string(),
        email: z.string(),
        firstName: z.string(),
        lastName: z.string().nullable(),
        role: z.string(),
        createdAt: z.string(),
    }),
    accessToken: z.string(),
    refreshToken: z.string(),
});
/**
 * Login request schema
 */
export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
});
/**
 * Login response schema
 */
export const loginResponseSchema = z.object({
    user: z.object({
        id: z.string(),
        email: z.string(),
        firstName: z.string(),
        lastName: z.string().nullable(),
        role: z.string(),
        createdAt: z.string(),
    }),
    accessToken: z.string(),
    refreshToken: z.string(),
});
/**
 * Refresh token request schema
 */
export const refreshSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});
/**
 * Refresh token response schema
 */
export const refreshResponseSchema = z.object({
    accessToken: z.string(),
});
/**
 * Logout request schema
 */
export const logoutSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});
/**
 * Logout response schema
 */
export const logoutResponseSchema = z.object({
    success: z.boolean(),
});
/**
 * Forgot password request schema
 */
export const forgotPasswordSchema = z.object({
    email: emailSchema,
});
/**
 * Forgot password response schema
 */
export const forgotPasswordResponseSchema = z.object({
    message: z.string(),
});
/**
 * Reset password request schema
 */
export const resetPasswordSchema = z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: passwordSchema,
});
/**
 * Reset password response schema
 */
export const resetPasswordResponseSchema = z.object({
    message: z.string(),
});
/**
 * Current user response schema
 */
export const currentUserResponseSchema = z.object({
    id: z.string(),
    email: z.string(),
    firstName: z.string(),
    lastName: z.string().nullable(),
    role: z.string(),
    createdAt: z.string(),
});
//# sourceMappingURL=validation.js.map