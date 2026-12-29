import { Redis } from "ioredis";

/** After Redis was away, one new try in this time; until then requests go on without it at once. */
const RETRY_MS = 5_000;

let client: Redis | null = null;
let endedAt = 0;

export function getRedis(): Redis {
  if (client) {
    if (client.status === "end" && Date.now() - endedAt > RETRY_MS) {
      endedAt = Date.now();
      client.connect().catch(() => undefined);
    }
    return client;
  }
  const url = process.env.REDIS_URL || "redis://localhost:6379";
  client = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 3) return null;
      return Math.min(times * 200, 2000);
    },
  });
  client.on("end", () => {
    endedAt = Date.now();
  });
  client.on("error", (err) => {
    console.error("[Redis] connection error:", err.message);
  });
  return client;
}

export async function closeRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
