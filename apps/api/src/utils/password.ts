import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

/**
 * Validate password strength requirements
 * - Minimum 8 characters
 * - At least 1 uppercase letter
 * - At least 1 digit
 * - At least 1 special character
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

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
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare plain password with hashed password
 * @param password Plain text password
 * @param hash Hashed password from database
 * @returns True if passwords match
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate random password (for testing/temporary use)
 * @returns Random 16-character password meeting strength requirements
 */
export function generateRandomPassword(): string {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const special = '!@#$%^&*()_+-=[]{};\':"|,.<>/?';

  let password = '';
  password += uppercase[randomInt(uppercase.length)];
  password += digits[randomInt(digits.length)];
  password += special[randomInt(special.length)];

  // Fill the rest with random characters from all sets
  const all = uppercase + lowercase + digits + special;
  for (let i = password.length; i < 16; i++) {
    password += all[randomInt(all.length)];
  }

  // Shuffle the password
  return password
    .split('')
    .map((char) => ({ char, order: randomInt(2 ** 32) }))
    .sort((a, b) => a.order - b.order)
    .map(({ char }) => char)
    .join('');
}
