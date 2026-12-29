import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import AIConnections from "@/components/AIConnections";
import { type Connection, CONNECTION_COLUMNS } from "@/lib/assistant/connections";
import { getDb } from "@/lib/db";
import { getActiveFamilyId, getFamilyPermissions } from "@/utils/auth/family-access";

export default async function ConnectionsPage() {
  const familyId = await getActiveFamilyId();
  const { isAdmin } = await getFamilyPermissions(familyId);
  if (!familyId || !isAdmin) redirect("/dashboard");
  const db = getDb(familyId);
  const [t, head, { data: family }] = await Promise.all([getTranslations("connections"), headers(), db.from("families").select("name").eq("id", familyId).maybeSingle()]);
  const { data } = await db.from("api_keys").select(CONNECTION_COLUMNS).order("created_at", { ascending: false }).execute();
  const host = head.get("x-forwarded-host") ?? head.get("host") ?? "";
  const scheme = head.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">{t("title")}</h1>
        <p className="font-medium text-stone-700 dark:text-stone-200">{(family as { name?: string } | null)?.name}</p>
        <p className="mt-1 text-stone-600 dark:text-stone-300">{t("intro")}</p>
      </div>
      <AIConnections familyId={familyId} initial={JSON.parse(JSON.stringify(data ?? [])) as Connection[]} address={`${scheme}://${host}/api/mcp`} />
    </div>
  );
}
