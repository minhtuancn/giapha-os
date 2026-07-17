import { validateEnv } from "@/lib/env-validation";

export function register() {
  // Validate environment variables on server startup
  validateEnv();
}
