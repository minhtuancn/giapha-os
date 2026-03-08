import * as bcrypt from 'bcrypt';
const SALT_ROUNDS = 12;
/**
 * Validate password strength requirements
 * - Minimum 8 characters
 * - At least 1 uppercase letter
 * - At least 1 digit
 * - At least 1 special character
 */
export function validatePasswordStrength(password) {
    const errors = [];
    if (password.length < 8) {
        errors.push('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(password)) {
        errors.push('Password must contain at least 1 uppercase letter');
    }
    if (!/[0-9]/.test(password)) {
        errors.push('Password must contain at least 1 digit');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
        errors.push('Password must contain at least 1 special character');
    }
    return {
        valid: errors.length === 0,
        errors,
    };
}
/**
 * Hash password using bcrypt
 * @param password Plain text password
 * @returns Hashed password
 */
export async function hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
}
/**
 * Compare plain password with hashed password
 * @param password Plain text password
 * @param hash Hashed password from database
 * @returns True if passwords match
 */
export async function comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
}
/**
 * Generate random password (for testing/temporary use)
 * @returns Random 16-character password meeting strength requirements
 */
export function generateRandomPassword() {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const digits = '0123456789';
    const special = '!@#$%^&*()_+-=[]{};\':"|,.<>/?';
    let password = '';
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += digits[Math.floor(Math.random() * digits.length)];
    password += special[Math.floor(Math.random() * special.length)];
    // Fill the rest with random characters from all sets
    const all = uppercase + lowercase + digits + special;
    for (let i = password.length; i < 16; i++) {
        password += all[Math.floor(Math.random() * all.length)];
    }
    // Shuffle the password
    return password
        .split('')
        .sort(() => Math.random() - 0.5)
        .join('');
}
//# sourceMappingURL=password.js.map