import { LocalAuthProvider } from "./local-auth";

let cachedProvider: LocalAuthProvider | null = null;

export function getAuth(): LocalAuthProvider {
  if (cachedProvider) return cachedProvider;
  cachedProvider = new LocalAuthProvider();
  return cachedProvider;
}

export function resetAuth(): void {
  cachedProvider = null;
}
