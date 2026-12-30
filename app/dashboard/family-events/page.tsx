import PageFrame from "@/components/PageFrame";
import { getTranslations } from "next-intl/server";
import type { FamilyEvent } from "@/types";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import FamilyEventsClient from "./FamilyEventsClient";

export default async function FamilyEventsPage() {
  const t = await getTranslations("familyEventsPage");
  const [db, { isAdmin }] = await Promise.all([getActiveFamilyDb(), getFamilyPermissions()]);
  const [{ data: events, error }, { data: branches }] = await Promise.all([
    db.from("family_events").select("*").order("event_date", { ascending: false }).execute(),
    db.from("branches").select("id, name").order("name").execute(),
  ]);
  if (error) throw new Error("Failed to load family events");

  // Stored with a time zone, edited as a calendar day.
  const initialEvents = ((events ?? []) as FamilyEvent[]).map((event) => ({
    ...event,
    event_date: event.event_date.slice(0, 10),
  }));

  return (
    <PageFrame width="list" title={t("title")} description={t("description")}>
      <FamilyEventsClient
        initialEvents={initialEvents}
        branches={branches ?? []}
        isAdmin={isAdmin}
      />
    </PageFrame>
  );
}
