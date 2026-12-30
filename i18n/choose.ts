import type { Locale } from "./routing";

/** The languages in their own words. */
export const LOCALE_NAMES: Record<Locale, string> = { vi: "Tiếng Việt", en: "English", zh: "漢字" };

/** Keeps something of this browser for a year; the server reads it with the next page. */
export function keepCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
}
