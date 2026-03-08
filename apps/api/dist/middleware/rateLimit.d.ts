import { FastifyInstance } from 'fastify';
/**
 * Configure rate limiting middleware for Fastify
 * Uses in-memory store (can be switched to Redis for distributed systems)
 */
export declare function configureRateLimit(fastify: FastifyInstance): Promise<void>;
/**
 * Create strict rate limiting for sensitive endpoints (login, register, password reset)
 * @param maxRequests Maximum requests allowed
 * @param windowMs Time window in milliseconds
 */
export declare function createStrictRateLimiter(maxRequests: number, windowMs: number): (key: string) => {
    allowed: boolean;
    remaining: number;
};
/**
 * Rate limiter instances for different endpoints
 */
export declare const rateLimiters: {
    login: (key: string) => {
        allowed: boolean;
        remaining: number;
    };
    register: (key: string) => {
        allowed: boolean;
        remaining: number;
    };
    passwordReset: (key: string) => {
        allowed: boolean;
        remaining: number;
    };
};
//# sourceMappingURL=rateLimit.d.ts.map