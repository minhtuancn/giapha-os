/**
 * What to show when something fails: the server's own words when they are in
 * the reader's language, or the page's. API routes and libraries answer in
 * English, and a production build replaces what a server action throws.
 */
export function readableError(error: unknown, fallback: string): string {
  const message = typeof error === "string" ? error : (error as { message?: unknown } | null)?.message;
  // Every sentence in Vietnamese or Chinese has a letter outside ASCII.
  return typeof message === "string" && /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F]|[\u00C0-\u024F\u1E00-\u1EFF]/.test(message) && !/server components render/i.test(message)
    ? message
    : fallback;
}
