import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getActiveFamilyDb, getFamilyPermissions } from "@/utils/auth/family-access";
import InvitationManager from "./InvitationManager";

export default async function InvitationsPage() {
  const { isAdmin } = await getFamilyPermissions();
  if (!isAdmin) redirect("/dashboard");

  const t = await getTranslations("invitations");
  const db = await getActiveFamilyDb();
  const [{ data: invitations }, { data: branches }] = await Promise.all([
    db.from("invitations").select("*").order("created_at", { ascending: false }).execute(),
    db.from("branches").select("id, name").order("name").execute(),
  ]);

  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="title">{t("title")}</h1>
        <p className="text-stone-500 mt-1 text-sm dark:text-stone-400">
          {t("description")}
        </p>
      </div>
      <InvitationManager
        invitations={invitations ?? []}
        branches={branches ?? []}
        baseUrl={`${protocol}://${host}`}
      />
    </main>
  );
}
