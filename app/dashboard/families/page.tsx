import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { House } from "@phosphor-icons/react/dist/ssr";

export default async function FamiliesIndexPage() {
  const t = await getTranslations("familyDetail");
  const user = await getUser();
  if (!user) redirect("/login");
  const db = getDb();
  const { data: memberships } = await db.from("family_members").select("family_id, role").eq("user_id", user.id).execute();
  const ids = (memberships ?? []).map((m: { family_id: string }) => m.family_id);
  const { data: families } = await db.from("families").select("id, name, slug, description").in("id", ids).eq("status", "active").order("name").execute();
  const roleOf = new Map((memberships ?? []).map((m: { family_id: string; role: string }) => [m.family_id, m.role]));
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-4">
        <h1 className="text-2xl font-serif font-bold text-stone-800 dark:text-stone-100">{t("myFamilies")}</h1>
        {(families ?? []).map((f: { id: string; name: string; slug: string; description?: string }) => (
          <Link key={f.id} href={`/f/${f.slug}/dashboard`} className="block rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 hover:border-teal-300 transition-colors dark:hover:border-teal-800">
            <p className="font-semibold text-stone-800 dark:text-stone-100 flex items-center gap-2"><House weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" /> {f.name}</p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{t("roleLine", { role: t(`roles.${roleOf.get(f.id) ?? "member"}`) })}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
