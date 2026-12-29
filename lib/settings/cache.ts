import { getDb } from "@/lib/db";
import { SystemSettingsConfig, DEFAULT_SYSTEM_SETTINGS } from "@/types";

/** Each part of the server keeps its own copy, so a change is seen within half a minute. */
const KEEP_MS = 30_000;
let cachedSettings: SystemSettingsConfig | null = null;
let readAt = 0;

export async function getSystemSettings(): Promise<SystemSettingsConfig> {
  if (cachedSettings && Date.now() - readAt < KEEP_MS) return cachedSettings;

  const db = getDb();
  const { data, error } = await db
    .from("system_settings")
    .select("*")
    .execute();

  if (error || !data || data.length === 0) {
    return DEFAULT_SYSTEM_SETTINGS;
  }

  const map: Record<string, any> = {};
  for (const row of data) {
    try {
      map[row.key] = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    } catch {
      map[row.key] = row.value;
    }
  }

  cachedSettings = {
    general: { ...DEFAULT_SYSTEM_SETTINGS.general, ...map.general },
    localization: { ...DEFAULT_SYSTEM_SETTINGS.localization, ...map.localization },
    currency: { ...DEFAULT_SYSTEM_SETTINGS.currency, ...map.currency },
    platform: { ...DEFAULT_SYSTEM_SETTINGS.platform, ...map.platform },
  };

  readAt = Date.now();
  return cachedSettings;
}

export function invalidateSettingsCache(): void {
  cachedSettings = null;
}
