interface Bucket {
  tokens: number;
  lastRefill: number;
}

const buckets = new Map<string, Bucket>();

interface RateLimitConfig {
  maxTokens: number;
  refillRate: number;
  windowMs: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxTokens: 60,
  refillRate: 1,
  windowMs: 60_000,
};

const AUTH_CONFIG: RateLimitConfig = {
  maxTokens: 10,
  refillRate: 0.1667,
  windowMs: 60_000,
};

function getKey(identifier: string, config: RateLimitConfig): string {
  const window = Math.floor(Date.now() / config.windowMs);
  return `${identifier}:${window}`;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig = DEFAULT_CONFIG,
): RateLimitResult {
  const key = getKey(identifier, config);
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket) {
    buckets.set(key, { tokens: config.maxTokens - 1, lastRefill: now });
    if (buckets.size > 10000) {
      const cutoff = now - config.windowMs * 2;
      for (const [k, v] of buckets) {
        if (v.lastRefill < cutoff) buckets.delete(k);
      }
    }
    return { allowed: true, remaining: config.maxTokens - 1, resetAt: now + config.windowMs };
  }

  const elapsed = (now - bucket.lastRefill) / 1000;
  bucket.tokens = Math.min(config.maxTokens, bucket.tokens + elapsed * config.refillRate);
  bucket.lastRefill = now;

  if (bucket.tokens < 1) {
    return { allowed: false, remaining: 0, resetAt: now + config.windowMs };
  }

  bucket.tokens -= 1;
  return { allowed: true, remaining: Math.floor(bucket.tokens), resetAt: now + config.windowMs };
}

export function rateLimitMiddleware(
  identifier: string,
  config?: RateLimitConfig,
): RateLimitResult {
  return checkRateLimit(identifier, config);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}
