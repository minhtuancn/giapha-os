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

  const db = getDb();

  const { data: branches } = await db
    .from("branches")
    .select("id, name, description, root_person_id, color, icon, created_at, updated_at")
    .order("created_at", { ascending: true })
    .execute();

  const { data: persons } = await db
    .from("persons")
    .select("id, full_name, birth_year")
    .order("full_name", { ascending: true })
    .execute();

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
      />
    </div>
  );
}
