import "server-only";
import { getDb } from "@/lib/db";

/** Whether strangers may make an account. Read each time: a closed door must be closed at once. */
export async function registrationOpen(): Promise<boolean> {
  const { data, error } = await getDb().from("system_settings").select("value").eq("key", "platform").maybeSingle();
  if (error) throw new Error("The registration setting cannot be read");
  return (data?.value as { registration_enabled?: boolean } | undefined)?.registration_enabled !== false;
}
