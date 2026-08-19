import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { getProfile } from "@/utils/auth/queries";
import {GitBranch} from "@phosphor-icons/react/ssr"
import { redirect } from "next/navigation";
import BranchManager from "@/components/BranchManager";
import { getTranslations } from "next-intl/server";

export default async function BranchesSettingsPage() {
  const t = await getTranslations("branches");
  const profile = await getProfile();
  if (profile?.role !== "admin") redirect("/dashboard");

  // Scope to the family the user is currently working in (set by the
  // FamilySelector dropdown). Falls back to all families when unknown.
  const cookieStore = await cookies();
  const familyId = cookieStore.get("current_family_id")?.value || undefined;

  const db = getDb(familyId);

  let branchesQuery = db
    .from("branches")
    .select("id, name, description, root_person_id, color, icon")
    .order("created_at", { ascending: true });
  if (familyId) branchesQuery = branchesQuery.eq("family_id", familyId);
  const { data: branches } = await branchesQuery.execute();

  let personsQuery = db
    .from("persons")
    .select("id, full_name, birth_year")
    .order("full_name", { ascending: true });
  if (familyId) personsQuery = personsQuery.eq("family_id", familyId);
  const { data: persons } = await personsQuery.execute();

  // Public-share settings so each branch card can generate a QR pointing to
  // the public tree filtered to that branch (?branchId=...).
  const [publicEnabledRow, publicTokenRow] = await Promise.all([
    db
      .from("family_settings")
      .select("setting_value")
      .eq("setting_key", "public_share_enabled")
      .maybeSingle(),
    db
      .from("family_settings")
      .select("setting_value")
      .eq("setting_key", "public_share_token")
      .maybeSingle(),
  ]);

  return (
    <div className="max-w-3xl mx-auto space-y-6 px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3">
        <GitBranch weight="duotone" className="size-6 text-amber-600" />
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900">{t("title")}</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {t("description")}
          </p>
        </div>
      </div>

      <BranchManager
        initialBranches={branches ?? []}
        persons={persons ?? []}
        publicShareEnabled={publicEnabledRow?.data?.setting_value === "true"}
        publicShareToken={publicTokenRow?.data?.setting_value ?? null}
      />
    </div>
  );
}
