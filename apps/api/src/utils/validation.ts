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
  password: z.string().min(1, 'Password is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
});

export type RegisterRequest = z.infer<typeof registerSchema>;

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

export type RegisterResponse = z.infer<typeof registerResponseSchema>;

/**
 * Login request schema
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export type LoginRequest = z.infer<typeof loginSchema>;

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

export type LoginResponse = z.infer<typeof loginResponseSchema>;

/**
 * Refresh token request schema
 */
export const refreshSchema = z.union([
  z.object({ refreshToken: z.string().min(1, 'Refresh token is required') }),
  z.object({ refresh_token: z.string().min(1, 'Refresh token is required') }),
]).transform((input) => ({
  refreshToken: 'refreshToken' in input ? input.refreshToken : input.refresh_token,
}));

export type RefreshRequest = z.infer<typeof refreshSchema>;

/**
 * Refresh token response schema
 */
export const refreshResponseSchema = z.object({
  accessToken: z.string(),
});

export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

/**
 * Logout request schema
 */
export const logoutSchema = z.union([
  z.object({ refreshToken: z.string().min(1, 'Refresh token is required') }),
  z.object({ refresh_token: z.string().min(1, 'Refresh token is required') }),
]).transform((input) => ({
  refreshToken: 'refreshToken' in input ? input.refreshToken : input.refresh_token,
}));

export type LogoutRequest = z.infer<typeof logoutSchema>;

/**
 * Logout response schema
 */
export const logoutResponseSchema = z.object({
  success: z.boolean(),
});

export type LogoutResponse = z.infer<typeof logoutResponseSchema>;

/**
 * Forgot password request schema
 */
export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>;

/**
 * Forgot password response schema
 */
export const forgotPasswordResponseSchema = z.object({
  message: z.string(),
});

export type ForgotPasswordResponse = z.infer<typeof forgotPasswordResponseSchema>;

/**
 * Reset password request schema
 */
export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required'),
  password: passwordSchema,
});

export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;

/**
 * Reset password response schema
 */
export const resetPasswordResponseSchema = z.object({
  message: z.string(),
});

export type ResetPasswordResponse = z.infer<typeof resetPasswordResponseSchema>;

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

export type CurrentUserResponse = z.infer<typeof currentUserResponseSchema>;
