/**
 * Validate password strength requirements
 * - Minimum 8 characters
 * - At least 1 uppercase letter
 * - At least 1 digit
 * - At least 1 special character
 */
export declare function validatePasswordStrength(password: string): {
    valid: boolean;
    errors: string[];
};
/**
 * Hash password using bcrypt
 * @param password Plain text password
 * @returns Hashed password
 */
export declare function hashPassword(password: string): Promise<string>;
/**
 * Compare plain password with hashed password
 * @param password Plain text password
 * @param hash Hashed password from database
 * @returns True if passwords match
 */
export declare function comparePassword(password: string, hash: string): Promise<boolean>;
/**
 * Generate random password (for testing/temporary use)
 * @returns Random 16-character password meeting strength requirements
 */
export declare function generateRandomPassword(): string;
//# sourceMappingURL=password.d.ts.map