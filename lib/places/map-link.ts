import "server-only";
import { type Coordinates, isMapLink, linkIn, readCoordinates } from "./coordinates";

const HOPS = 5;

/**
 * Where a map link leads. Short links are followed step by step, and only as
 * long as they stay with Google or Apple: nobody can point the server elsewhere.
 */
export async function followMapLink(text: string): Promise<Coordinates | null> {
  let url = linkIn(text);
  for (let hop = 0; url && hop <= HOPS; hop++) {
    const found = readCoordinates(url.href);
    if (found) return found;
    if (!isMapLink(url)) return null;
    const wrapped: string | null = url.hostname.startsWith("consent.") ? url.searchParams.get("continue") : null;
    if (wrapped) {
      url = linkIn(wrapped);
      continue;
    }
    const response: Response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Mozilla/5.0" } });
    const next: string | null = response.headers.get("location");
    await response.body?.cancel();
    if (!next) return null;
    url = URL.canParse(next, url) ? new URL(next, url) : null;
  }
  return null;
}
