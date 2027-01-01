/** Public address of this deployment, without a trailing slash. */
export function getSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/**
 * The address the visitor used, for redirects. Behind the proxy the server
 * itself listens on an inner address (0.0.0.0:3000), which request.url names.
 */
export function requestOrigin(request: Request): string {
  const inner = new URL(request.url);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0].trim() || request.headers.get("host");
  if (!host) return inner.origin;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || inner.protocol.replace(/:$/, "");
  return `${proto}://${host}`;
}
