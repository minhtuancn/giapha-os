import type { AuthProvider } from "./types";

let cachedProvider: AuthProvider | null = null;

export function getAuth(): AuthProvider {
  if (cachedProvider) return cachedProvider;
  const provider = process.env.AUTH_PROVIDER || "supabase";
  switch (provider) {
    case "supabase": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { SupabaseAuthProvider } = require("./supabase-auth");
      cachedProvider = new SupabaseAuthProvider();
      return cachedProvider;
    }
    default:
      throw new Error(`Unknown AUTH_PROVIDER: ${provider}`);
  }
}

export function resetAuth(): void {
  cachedProvider = null;
}
