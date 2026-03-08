import rateLimit from '@fastify/rate-limit';
import { FastifyInstance } from 'fastify';

/**
 * Configure rate limiting middleware for Fastify
 * Uses in-memory store (can be switched to Redis for distributed systems)
 */
export async function configureRateLimit(fastify: FastifyInstance): Promise<void> {
  await fastify.register(rateLimit, {
    max: 100, // Default: 100 requests
    timeWindow: '15 minutes',
    cache: 10000, // Number of records to cache
    allowList: ['127.0.0.1'], // Whitelist localhost
    redis: process.env.REDIS_URL ? process.env.REDIS_URL : undefined,
  });
}

/**
 * Create strict rate limiting for sensitive endpoints (login, register, password reset)
 * @param maxRequests Maximum requests allowed
 * @param windowMs Time window in milliseconds
 */
export function createStrictRateLimiter(maxRequests: number, windowMs: number) {
  // This is a simple in-memory rate limiter for demonstration
  // In production, use Redis for distributed rate limiting
  const attemptMap = new Map<string, number[]>();

  return (key: string): { allowed: boolean; remaining: number } => {
    const now = Date.now();
    const attempts = attemptMap.get(key) || [];

    // Remove old attempts outside the window
    const recentAttempts = attempts.filter(time => now - time < windowMs);

    if (recentAttempts.length >= maxRequests) {
      return { allowed: false, remaining: 0 };
    }

    recentAttempts.push(now);
    attemptMap.set(key, recentAttempts);

    return { allowed: true, remaining: maxRequests - recentAttempts.length };
  };
}

/**
 * Rate limiter instances for different endpoints
 */
export const rateLimiters = {
  // 3 failed login attempts per 5 minutes per IP
  login: createStrictRateLimiter(3, 5 * 60 * 1000),

  // 5 registration attempts per 15 minutes per IP
  register: createStrictRateLimiter(5, 15 * 60 * 1000),

  // 3 password reset attempts per hour per email
  passwordReset: createStrictRateLimiter(3, 60 * 60 * 1000),
};
