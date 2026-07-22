/**
 * @jest-environment jsdom
 */
import {
  parseToken,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  isTokenExpired,
  getTokenExpiry,
  isAccessTokenValid,
  getTimeUntilExpiry,
  shouldRefreshToken,
  getCurrentUser
} from '@/utils/auth/jwt';

describe('jwt utils', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(document, 'cookie', {
      writable: true,
      value: '',
    });
  });

  const createToken = (payload: any) => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(JSON.stringify(payload));
    const signature = 'signature';
    return `${header}.${body}.${signature}`;
  };

  it('parseToken works correctly', () => {
    const payload = { userId: '123', email: 'test@example.com', role: 'admin', exp: 123456 };
    const token = createToken(payload);
    expect(parseToken(token)).toEqual(payload);
  });

  it('parseToken returns null for invalid token', () => {
    expect(parseToken('invalid')).toBeNull();
    expect(parseToken('invalid.token.here.extra')).toBeNull();
  });

  it('setTokens and getTokens work', () => {
    setTokens('access123', 'refresh456');
    expect(getAccessToken()).toBe('access123');
    expect(getRefreshToken()).toBe('refresh456');
  });

  it('clearTokens works', () => {
    setTokens('access123', 'refresh456');
    clearTokens();
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it('isTokenExpired handles valid expiration', () => {
    const now = Math.floor(Date.now() / 1000);
    // Expires in 1 hour
    const token = createToken({ exp: now + 3600 });
    expect(isTokenExpired(token)).toBe(false);
  });

  it('isTokenExpired handles expired token', () => {
    const now = Math.floor(Date.now() / 1000);
    // Expired 1 hour ago
    const token = createToken({ exp: now - 3600 });
    expect(isTokenExpired(token)).toBe(true);
  });

  it('isTokenExpired returns true for null or invalid token', () => {
    expect(isTokenExpired(null)).toBe(true);
    expect(isTokenExpired('invalid')).toBe(true);
  });

  it('getTokenExpiry works', () => {
    const token = createToken({ exp: 1000000 });
    const expiry = getTokenExpiry(token);
    expect(expiry?.getTime()).toBe(1000000000);
  });

  it('getTokenExpiry returns null for null or invalid token', () => {
    expect(getTokenExpiry(null)).toBeNull();
    expect(getTokenExpiry('invalid')).toBeNull();
  });

  it('isAccessTokenValid works', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = createToken({ exp: now + 3600 });
    setTokens(token, 'refresh');
    expect(isAccessTokenValid()).toBe(true);
  });

  it('getTimeUntilExpiry works', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = createToken({ exp: now + 3600 });
    setTokens(token, 'refresh');
    const time = getTimeUntilExpiry();
    expect(time).toBeGreaterThan(3500);
    expect(time).toBeLessThanOrEqual(3600);
  });

  it('getTimeUntilExpiry returns 0 for no token', () => {
    expect(getTimeUntilExpiry()).toBe(0);
  });

  it('shouldRefreshToken works', () => {
    const now = Math.floor(Date.now() / 1000);
    // 4 minutes left
    const token = createToken({ exp: now + 240 });
    setTokens(token, 'refresh');
    expect(shouldRefreshToken()).toBe(true);
    
    // 10 minutes left
    const token2 = createToken({ exp: now + 600 });
    setTokens(token2, 'refresh');
    expect(shouldRefreshToken()).toBe(false);
  });

  it('getCurrentUser works', () => {
    const now = Math.floor(Date.now() / 1000);
    const payload = { userId: '123', email: 'test@example.com', role: 'admin', exp: now + 3600 };
    const token = createToken(payload);
    setTokens(token, 'refresh');
    expect(getCurrentUser()).toEqual(payload);
  });

  it('getCurrentUser returns null if token expired', () => {
    const now = Math.floor(Date.now() / 1000);
    const payload = { userId: '123', email: 'test@example.com', role: 'admin', exp: now - 3600 };
    const token = createToken(payload);
    setTokens(token, 'refresh');
    expect(getCurrentUser()).toBeNull();
  });
});
