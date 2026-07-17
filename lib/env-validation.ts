/**
 * Environment validation — runs once on app startup.
 * Logs warnings for missing optional vars, throws for required ones.
 */

const REQUIRED_SERVER_VARS = [
  "JWT_SECRET",
  "DATABASE_URL",
] as const;

const RECOMMENDED_VARS = [
  "CRON_SECRET",
  "REDIS_URL",
  "MINIO_ENDPOINT",
  "MINIO_ACCESS_KEY",
  "MINIO_SECRET_KEY",
] as const;

let validated = false;

export function validateEnv() {
  if (validated) return;
  validated = true;

  const missing: string[] = [];
  const warnings: string[] = [];

  for (const key of REQUIRED_SERVER_VARS) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }

  for (const key of RECOMMENDED_VARS) {
    if (!process.env[key]) {
      warnings.push(key);
    }
  }

  if (missing.length > 0) {
    console.error(`[ENV] CRITICAL: Missing required environment variables: ${missing.join(", ")}`);
    console.error("[ENV] The application may not function correctly without these variables.");
    // In production, fail fast
    if (process.env.NODE_ENV === "production") {
      throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }
  }

  if (warnings.length > 0) {
    console.warn(`[ENV] WARNING: Missing recommended environment variables: ${warnings.join(", ")}`);
  }

  // Validate JWT_SECRET strength
  const jwtSecret = process.env.JWT_SECRET;
  if (jwtSecret && jwtSecret.length < 32) {
    console.warn("[ENV] WARNING: JWT_SECRET is shorter than 32 characters. Consider using a stronger secret.");
  }

  console.log("[ENV] Environment validation passed.");
}
