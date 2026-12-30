import "server-only";
import type { Corner } from "@/lib/graves/plan";
import { type MapElement, type MapFind, questionAt, readOpenMap } from "./open-map";

/** Public query services of the open map. Each is busy at times, so they are asked in turn. */
const SERVICES = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const DAY = 86_400_000;
const answers = new Map<string, { until: number; elements: MapElement[] }>();

/** Asks with the coordinates of the cemetery alone; throws when no service answers. */
export async function askOpenMap(at: Corner): Promise<MapFind | null> {
  const question = questionAt(...at);
  const kept = answers.get(question);
  if (kept && kept.until > Date.now()) return readOpenMap(kept.elements, at);
  for (const service of SERVICES) {
    try {
      const response = await fetch(service, {
        method: "POST",
        body: new URLSearchParams({ data: question }),
        headers: { Accept: "application/json", "User-Agent": "giapha-os" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) continue;
      const { elements } = (await response.json()) as { elements?: MapElement[] };
      if (!Array.isArray(elements)) continue;
      if (answers.size >= 200) answers.delete(answers.keys().next().value!);
      answers.set(question, { until: Date.now() + DAY, elements });
      return readOpenMap(elements, at);
    } catch {
      // Too slow, or an error page: the next one.
    }
  }
  throw new Error("no answer");
}
