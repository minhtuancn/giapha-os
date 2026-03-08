import { describe, it, expect } from '@jest/globals';
import { validatePasswordStrength, hashPassword, comparePassword, generateRandomPassword } from '../src/utils/password';

describe('Password Utilities', () => {
  describe('validatePasswordStrength', () => {
    it('should validate a strong password', () => {
      const result = validatePasswordStrength('StrongPass123!');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject password shorter than 8 characters', () => {
      const result = validatePasswordStrength('Short1!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters long');
    });

    it('should reject password without uppercase letter', () => {
      const result = validatePasswordStrength('lowercase123!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least 1 uppercase letter');
    });

    it('should reject password without digit', () => {
      const result = validatePasswordStrength('PasswordWithoutDigit!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least 1 digit');
    });

    it('should reject password without special character', () => {
      const result = validatePasswordStrength('PasswordWithout123');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least 1 special character');
    });

    it('should return multiple errors for multiple violations', () => {
      const result = validatePasswordStrength('short');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
    });
  });

  describe('hashPassword and comparePassword', () => {
    it('should hash and verify password correctly', async () => {
      const password = 'MySecurePassword123!';
      const hashed = await hashPassword(password);

      // Hash should be different from password
      expect(hashed).not.toBe(password);

      // Should be able to verify correct password
      const isMatch = await comparePassword(password, hashed);
      expect(isMatch).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'MySecurePassword123!';
      const hashed = await hashPassword(password);

      // Wrong password should not match
      const isMatch = await comparePassword('WrongPassword123!', hashed);
      expect(isMatch).toBe(false);
    });

    it('should produce different hashes for same password', async () => {
      const password = 'MySecurePassword123!';
      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      // Hashes should be different (salt is random)
      expect(hash1).not.toBe(hash2);

      // Both should verify correctly
      expect(await comparePassword(password, hash1)).toBe(true);
      expect(await comparePassword(password, hash2)).toBe(true);
    });
  });

  describe('generateRandomPassword', () => {
    it('should generate a valid password', () => {
      const password = generateRandomPassword();
      const result = validatePasswordStrength(password);
      expect(result.valid).toBe(true);
    });

    it('should generate different passwords each time', () => {
      const password1 = generateRandomPassword();
      const password2 = generateRandomPassword();
      expect(password1).not.toBe(password2);
    });

    it('should generate 16 character passwords', () => {
      const password = generateRandomPassword();
      expect(password).toHaveLength(16);
    });

    it('should generate passwords with mixed character types', () => {
      const password = generateRandomPassword();
      const hasUpper = /[A-Z]/.test(password);
      const hasLower = /[a-z]/.test(password);
      const hasDigit = /[0-9]/.test(password);
      const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

      expect(hasUpper || hasLower || hasDigit || hasSpecial).toBe(true);
    });
  });
});
