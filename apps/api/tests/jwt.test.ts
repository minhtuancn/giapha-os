import { describe, it, expect } from '@jest/globals';
import {
  generateAccessTokenPayload,
  generateRefreshTokenPayload,
  generateResetToken,
  getTokenExpiry,
  isTokenValid,
} from '../src/utils/jwt';

describe('JWT Utilities', () => {
  describe('generateAccessTokenPayload', () => {
    it('should generate access token payload with correct structure', () => {
      const userId = 'user-123';
      const role = 'admin';

      const payload = generateAccessTokenPayload(userId, role);

      expect(payload.userId).toBe(userId);
      expect(payload.role).toBe(role);
      expect(payload.iat).toBeDefined();
      expect(payload.exp).toBeDefined();
      expect(payload.exp).toBeGreaterThan(payload.iat!);
    });

    it('should set access token to expire in 15 minutes', () => {
      const payload = generateAccessTokenPayload('user-123', 'user');
      const expiryTime = (payload.exp! - payload.iat!) * 1000; // Convert to ms
      const fifteenMinutesInMs = 15 * 60 * 1000;

      // Allow 1 second tolerance
      expect(Math.abs(expiryTime - fifteenMinutesInMs)).toBeLessThan(1000);
    });

    it('should handle default role', () => {
      const payload = generateAccessTokenPayload('user-123', '');
      expect(payload.role).toBe('user');
    });
  });

  describe('generateRefreshTokenPayload', () => {
    it('should generate refresh token payload with correct structure', () => {
      const userId = 'user-123';
      const payload = generateRefreshTokenPayload(userId);

      expect(payload.userId).toBe(userId);
      expect(payload.role).toBe('user');
      expect(payload.iat).toBeDefined();
      expect(payload.exp).toBeDefined();
    });

    it('should set refresh token to expire in 30 days', () => {
      const payload = generateRefreshTokenPayload('user-123');
      const expiryTime = (payload.exp! - payload.iat!) * 1000; // Convert to ms
      const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000;

      // Allow 1 second tolerance
      expect(Math.abs(expiryTime - thirtyDaysInMs)).toBeLessThan(1000);
    });
  });

  describe('generateResetToken', () => {
    it('should generate a reset token', () => {
      const token = generateResetToken();
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
    });

    it('should generate unique tokens', () => {
      const token1 = generateResetToken();
      const token2 = generateResetToken();
      expect(token1).not.toBe(token2);
    });

    it('should generate long tokens (64 hex characters)', () => {
      const token = generateResetToken();
      // Two UUIDs with dashes removed = 64 characters
      expect(token.length).toBe(64);
    });

    it('should generate hex-only tokens', () => {
      const token = generateResetToken();
      expect(/^[a-f0-9]{64}$/.test(token)).toBe(true);
    });
  });

  describe('getTokenExpiry', () => {
    it('should return a date in the future', () => {
      const expiry = getTokenExpiry(3600); // 1 hour
      expect(expiry.getTime()).toBeGreaterThan(new Date().getTime());
    });

    it('should set expiry to correct time in future', () => {
      const expirySeconds = 3600; // 1 hour
      const expiry = getTokenExpiry(expirySeconds);
      const now = new Date();

      // Calculate expected expiry time
      const expectedExpiry = new Date(now.getTime() + expirySeconds * 1000);

      // Allow 1 second tolerance
      expect(Math.abs(expiry.getTime() - expectedExpiry.getTime())).toBeLessThan(1000);
    });

    it('should handle different time intervals', () => {
      const expiry15min = getTokenExpiry(15 * 60);
      const expiry30day = getTokenExpiry(30 * 24 * 60 * 60);

      expect(expiry30day.getTime()).toBeGreaterThan(expiry15min.getTime());
    });
  });

  describe('isTokenValid', () => {
    it('should return true for future expiry dates', () => {
      const futureDate = new Date(Date.now() + 60000); // 1 minute in future
      expect(isTokenValid(futureDate)).toBe(true);
    });

    it('should return false for past expiry dates', () => {
      const pastDate = new Date(Date.now() - 60000); // 1 minute in past
      expect(isTokenValid(pastDate)).toBe(false);
    });

    it('should return false for current time (already expired)', () => {
      const now = new Date();
      expect(isTokenValid(now)).toBe(false);
    });

    it('should handle edge case near expiry', () => {
      // Just slightly in the future
      const almostNow = new Date(Date.now() + 100);
      expect(isTokenValid(almostNow)).toBe(true);

      // Just slightly in the past
      const justPassed = new Date(Date.now() - 100);
      expect(isTokenValid(justPassed)).toBe(false);
    });
  });
});
