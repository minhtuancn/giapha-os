import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getUser } from "@/utils/auth/queries";
import { redirect } from "next/navigation";
import { House, PencilSimple, Plus } from "@phosphor-icons/react/dist/ssr";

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
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="title">{t("myFamilies")}</h1>
        <Link href="/families/new" className="btn-primary min-h-11">
          <Plus className="size-4" aria-hidden="true" />
          {t("add")}
        </Link>
      </div>
      <ul className="space-y-4">
        {(families ?? []).map((f: { id: string; name: string; slug: string; description?: string }) => {
          const role = roleOf.get(f.id) ?? "member";
          return (
            <li key={f.id} className="flex flex-wrap items-center gap-4 rounded-3xl border border-stone-200 bg-white p-5 dark:border-stone-700 dark:bg-stone-900">
              <div className="min-w-0 flex-1 basis-60">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 dark:text-stone-100">
                  <House weight="duotone" className="size-5 shrink-0 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  {f.name}
                </h2>
                {f.description && <p className="mt-1 line-clamp-2 text-base text-stone-600 dark:text-stone-300">{f.description}</p>}
                <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t("roleLine", { role: t(`roles.${role}`) })}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/f/${f.slug}/dashboard`} className="btn min-h-11">{t("open")}</Link>
                <Link href={`/dashboard/families/${f.id}`} className="btn min-h-11">{t("details")}</Link>
                {["owner", "admin"].includes(role) && (
                  <Link href={`/dashboard/families/edit?id=${f.id}`} className="btn min-h-11">
                    <PencilSimple weight="duotone" className="size-4" aria-hidden="true" />
                    {t("edit")}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
