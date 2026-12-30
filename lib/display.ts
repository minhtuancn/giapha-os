import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSystemSettings } from "@/lib/settings";
import { type Dates, dates, type Display, DISPLAY_COOKIE, readDisplay, USUAL } from "@/utils/dates";

/** What the reader chose, or else what the platform admin set. */
export const getDisplay = cache(async (): Promise<Display> => {
  const settings = await getSystemSettings().catch(() => null);
  const usual: Display = settings ? { date: settings.localization.date_format, clock: settings.localization.time_format === "hh:mm A" ? "12" : "24" } : USUAL;
  return readDisplay((await cookies()).get(DISPLAY_COOKIE)?.value, usual);
});

export const getDates = async (): Promise<Dates> => dates(await getDisplay());
