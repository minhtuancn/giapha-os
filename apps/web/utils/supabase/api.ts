import { createClient } from "@supabase/supabase-js";

/**
 * Client for API v1 endpoints (used after API key validation).
 * Uses service role to bypass RLS — API key auth is handled at the application layer.
 * This avoids relying on anon RLS policies which could be misconfigured.
 */
export function createApiSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required for API endpoints"
    );
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Service-role client for internal server operations (bypasses RLS).
 *  Used only in Route Handlers to read sensitive settings like api_key_value.
 *  SUPABASE_SERVICE_ROLE_KEY must be set; without it API key validation cannot work. */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required for API key validation"
    );
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
